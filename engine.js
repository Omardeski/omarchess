const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BUNDLED_STOCKFISH = path.join(__dirname, 'bin', 'stockfish');
const STOCKFISH_PATH =
  process.env.STOCKFISH_PATH ||
  (fs.existsSync(BUNDLED_STOCKFISH) ? BUNDLED_STOCKFISH : '/usr/games/stockfish');

/**
 * Normalize a FEN to its position key (board + turn + castling + ep) for accurate transposition caching.
 */
function fenCacheKey(fen, depth, multipv) {
  const parts = String(fen).split(' ');
  const posKey = parts.slice(0, 4).join(' ');
  return `${posKey}|d${depth}|m${multipv}`;
}

class EvalCache {
  constructor(maxEntries = 4000) {
    this.maxEntries = maxEntries;
    this.map = new Map();
  }

  get(fen, depth, multipv) {
    // Exact match first
    const key = fenCacheKey(fen, depth, multipv);
    const hit = this.map.get(key);
    if (hit) {
      // Refresh LRU order
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    // Also reuse if we already cached a deeper or higher-MultiPV analysis for the exact same position!
    const parts = String(fen).split(' ').slice(0, 4).join(' ');
    for (let d = depth; d <= depth + 4; d++) {
      for (let m = multipv; m <= 3; m++) {
        const altKey = `${parts}|d${d}|m${m}`;
        const alt = this.map.get(altKey);
        if (alt && alt.lines.length >= multipv) {
          return {
            ...alt,
            lines: alt.lines.slice(0, multipv),
            cached: true,
          };
        }
      }
    }
    return null;
  }

  set(fen, depth, multipv, value) {
    const key = fenCacheKey(fen, depth, multipv);
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
    }
  }
}

class StockfishEngine {
  constructor({ threads, hashMb } = {}) {
    // On Cloud Run Starter Tier (1 vCPU), using Threads=1 avoids OS context-switch thrashing!
    const detectedCpus = Math.max(1, os.cpus().length);
    this.threads =
      threads || (process.env.K_SERVICE ? 1 : Math.min(4, detectedCpus));
    this.hashMb = hashMb || (process.env.K_SERVICE ? 64 : 128);
    this.proc = null;
    this.ready = false;
    this.buffer = '';
    this.listeners = new Set();
    this.queue = Promise.resolve();
    this.engineName = 'Stockfish 16 NNUE';
    this.currentMultiPv = null;
    this.needsSync = false;
    this.cache = new EvalCache(5000);
  }

  async init() {
    if (this.proc && this.ready) return;

    this.proc = spawn(STOCKFISH_PATH, [], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    this.proc.on('error', (err) => {
      console.error('Stockfish process error:', err);
      this.ready = false;
    });

    this.proc.on('exit', (code) => {
      console.warn(`Stockfish exited with code ${code}`);
      this.proc = null;
      this.ready = false;
      this.currentMultiPv = null;
    });

    this.proc.stderr?.setEncoding('utf8');
    this.proc.stderr?.on('data', (chunk) => {
      console.error('[Stockfish stderr]', chunk.trim());
    });

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk;
      const lines = this.buffer.split(/\r?\n/);
      this.buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        if (line.startsWith('id name ')) {
          this.engineName = line.slice(8).trim();
        }
        for (const fn of this.listeners) {
          fn(line);
        }
      }
    });

    try {
      await this._sendAndWait('uci', (line) => line === 'uciok', 30000);
      this._send(`setoption name Threads value ${this.threads}`);
      this._send(`setoption name Hash value ${this.hashMb}`);
      this._send('setoption name MultiPV value 1');
      this.currentMultiPv = 1;
      await this._sendAndWait('isready', (line) => line === 'readyok', 30000);
      this.ready = true;
    } catch (err) {
      this.shutdown();
      throw err;
    }
  }

  _send(cmd) {
    if (!this.proc || !this.proc.stdin.writable) {
      throw new Error('Stockfish process is not running');
    }
    this.proc.stdin.write(cmd + '\n');
  }

  _sendAndWait(cmd, predicate, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const collected = [];
      const onLine = (line) => {
        collected.push(line);
        if (predicate(line)) {
          clearTimeout(timer);
          this.listeners.delete(onLine);
          resolve(collected);
        }
      };
      this.listeners.add(onLine);
      timer = setTimeout(() => {
        this.listeners.delete(onLine);
        reject(new Error(`Stockfish timeout waiting for response to: ${cmd}`));
      }, timeoutMs);
      try {
        this._send(cmd);
      } catch (err) {
        clearTimeout(timer);
        this.listeners.delete(onLine);
        reject(err);
      }
    });
  }

  async resetGame() {
    // Keep Hash warm across games? Actually ucinewgame clears hash; we DON'T need to clear hash
    // between games because Stockfish hashes full Zobrist keys cleanly — keeping hash warm
    // makes opening/common positions near-instant across reviews!
    return this._enqueue(async () => {
      await this.init();
    });
  }

  _enqueue(task) {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  /**
   * Analyze a single FEN position with LRU caching, zero redundant setoption overhead,
   * and optional node/time ceiling for ultra-fast consistent reviews.
   * Returns lines normalized to WHITE's perspective (positive = White better).
   */
  analyzeFen(
    fen,
    {
      depth = 16,
      multipv = 1,
      movetimeMs = null,
      maxNodes = null,
      useCache = true,
      signal = null,
    } = {}
  ) {
    if (useCache) {
      const cached = this.cache.get(fen, depth, multipv);
      if (cached) {
        return Promise.resolve({ ...cached, cached: true });
      }
    }

    return this._enqueue(async () => {
      if (signal?.aborted) {
        throw new Error('ABORTED');
      }

      // Re-check cache after queue wait
      if (useCache) {
        const cached = this.cache.get(fen, depth, multipv);
        if (cached) {
          return { ...cached, cached: true };
        }
      }

      await this.init();

      if (this.needsSync) {
        this.needsSync = false;
        await this._sendAndWait('isready', (l) => l === 'readyok', 10000);
      }

      const sideToMove = fen.split(' ')[1] || 'w';
      const sign = sideToMove === 'w' ? 1 : -1;

      // Only send setoption when MultiPV actually changes! (Saves sync stalls every ply)
      if (this.currentMultiPv !== multipv) {
        this._send(`setoption name MultiPV value ${multipv}`);
        this.currentMultiPv = multipv;
        await this._sendAndWait('isready', (l) => l === 'readyok', 10000);
      }

      this._send(`position fen ${fen}`);

      const pvMap = new Map();
      let maxDepthSeen = 0;
      let bestMoveFromEngine = null;

      let goCmd;
      if (movetimeMs) {
        goCmd = `go depth ${depth} movetime ${movetimeMs}`;
      } else if (maxNodes) {
        goCmd = `go depth ${depth} nodes ${maxNodes}`;
      } else {
        goCmd = `go depth ${depth}`;
      }

      await new Promise((resolve, reject) => {
        let timer = null;
        let finished = false;

        const finish = (err) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          this.listeners.delete(onLine);
          if (signal) signal.removeEventListener('abort', onAbort);
          if (err) reject(err);
          else resolve();
        };

        const onAbort = () => {
          this.needsSync = true;
          try {
            this._send('stop');
          } catch (_) {}
          finish(new Error('ABORTED'));
        };

        const onLine = (line) => {
          if (line.startsWith('info ') && line.includes(' pv ')) {
            const parsed = parseInfoLine(line, sign);
            if (parsed) {
              if (parsed.depth >= maxDepthSeen) {
                maxDepthSeen = parsed.depth;
              }
              const existing = pvMap.get(parsed.multipv);
              // Always accept higher depth; at same depth prefer exact score over bound; never discard if empty!
              if (
                !existing ||
                parsed.depth > existing.depth ||
                (parsed.depth === existing.depth && (!parsed.isBound || existing.isBound))
              ) {
                pvMap.set(parsed.multipv, parsed);
              }
            }
          } else if (line.startsWith('bestmove ')) {
            const parts = line.trim().split(/\s+/);
            if (parts[1] && parts[1] !== '(none)') {
              bestMoveFromEngine = parts[1];
            }
            finish();
          }
        };

        this.listeners.add(onLine);
        if (signal) {
          if (signal.aborted) return onAbort();
          signal.addEventListener('abort', onAbort, { once: true });
        }

        timer = setTimeout(() => {
          this.needsSync = true;
          try {
            this._send('stop');
          } catch (_) {}
          finish();
        }, 20000);

        try {
          this._send(goCmd);
        } catch (err) {
          finish(err);
        }
      });

      const lines = Array.from(pvMap.values())
        .sort((a, b) => a.multipv - b.multipv)
        .map((item) => ({
          rank: item.multipv,
          depth: item.depth,
          scoreType: item.scoreType,
          score: item.score,
          moveUci: item.pv[0] || bestMoveFromEngine || null,
          pvUci: item.pv,
        }));

      // Safety fallback: if movetime cut off before any info pv line arrived, never return empty on a live position!
      if (lines.length === 0 && bestMoveFromEngine) {
        lines.push({
          rank: 1,
          depth: Math.max(1, maxDepthSeen),
          scoreType: 'cp',
          score: 0,
          moveUci: bestMoveFromEngine,
          pvUci: [bestMoveFromEngine],
        });
      }

      const result = {
        engine: this.engineName,
        depth: maxDepthSeen || depth,
        sideToMove,
        lines,
      };

      if (useCache && lines.length > 0 && maxDepthSeen >= 4) {
        this.cache.set(fen, depth, multipv, result);
      }

      return result;
    });
  }

  shutdown() {
    if (this.proc) {
      try {
        this._send('quit');
      } catch (_) {}
      this.proc.kill();
      this.proc = null;
      this.ready = false;
      this.currentMultiPv = null;
    }
  }
}

function parseInfoLine(line, whiteSign) {
  const isBound = line.includes(' upperbound ') || line.includes(' lowerbound ');
  const depthMatch = line.match(/\bdepth (\d+)/);
  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvIdx = line.indexOf(' pv ');

  if (!depthMatch || !scoreMatch || pvIdx === -1) return null;

  const depth = parseInt(depthMatch[1], 10);
  const multipv = multipvMatch ? parseInt(multipvMatch[1], 10) : 1;
  const scoreType = scoreMatch[1];
  const rawScore = parseInt(scoreMatch[2], 10);
  const score = rawScore * whiteSign;
  const pv = line
    .slice(pvIdx + 4)
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return { depth, multipv, scoreType, score, pv, isBound };
}

module.exports = { StockfishEngine };
