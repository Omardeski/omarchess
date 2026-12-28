const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { createInterface } = require('node:readline');

const bundled = path.join(__dirname, 'bin', 'stockfish');
const executable = process.env.STOCKFISH_PATH ||
  (fs.existsSync(bundled) ? bundled : '/usr/games/stockfish');

class StockfishEngine {
  constructor({ threads = 1, hashMb = 64 } = {}) {
    this.threads = threads;
    this.hashMb = hashMb;
    this.engineName = 'Stockfish';
    this.queue = Promise.resolve();
    this.cache = new Map();
  }

  // One active UCI command per process. A stopped search must never supply
  // bestmove to a later request, even if readyok arrives before bestmove.
  shutdown() {
    const proc = this.proc;
    this.proc = null;
    this.pending?.reject(new Error('توقّف محرك الشطرنج.'));
    proc?.kill();
  }

  async init(signal) {
    if (this.proc) return;
    const proc = spawn(executable, [], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.proc = proc;
    const failed = () => {
      if (proc === this.proc) this.shutdown();
    };
    proc.once('error', failed);
    proc.once('exit', failed);
    proc.stdin.on('error', failed);
    const stdout = createInterface({ input: proc.stdout });
    stdout.on('error', failed);
    stdout.on('line', line => {
      if (proc !== this.proc) return;
      if (line.startsWith('id name ')) this.engineName = line.slice(8).trim();
      this.pending?.line(line);
    });
    await this.command('uci', line => line === 'uciok', signal);
    this.send(`setoption name Threads value ${this.threads}`);
    this.send(`setoption name Hash value ${this.hashMb}`);
    this.multipv = 1;
    await this.command('isready', line => line === 'readyok', signal);
  }

  send(cmd) {
    if (!this.proc?.stdin.writable) throw new Error('المحرك غير متاح.');
    this.proc.stdin.write(cmd + '\n');
  }

  async command(cmd, done, signal) {
    signal?.throwIfAborted();
    let timer, abort;
    try {
      await new Promise((resolve, reject) => {
        abort = () => reject(new Error('ABORTED'));
        signal?.addEventListener('abort', abort, { once: true });
        timer = setTimeout(() => reject(new Error('انتهت مهلة المحرك.')), 90000);
        this.pending = { reject, line(line) { if (done(line)) resolve(); } };
        this.send(cmd);
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      this.pending = null;
    }
  }

  ready() {
    const next = this.queue.then(async () => {
      try {
        await this.init();
      } catch (error) {
        this.shutdown();
        throw error;
      }
      return this.engineName;
    });
    this.queue = next.catch(() => {});
    return next;
  }

  analyzeFen(fen, { depth = 16, multipv = 1, signal, history = '', searchMoves = [] } = {}) {
    const position = history || fen;
    const roots = [...new Set(searchMoves)].sort();
    if (roots.length && (roots.length < multipv || roots.some(m => !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))) {
      throw new Error('Invalid root move set');
    }
    const key = `${position}|${multipv}|${roots.join(',')}`;
    const run = async () => {
      signal?.throwIfAborted();
      const hit = this.cache.get(key);
      if (hit && hit.depth >= depth) {
        this.cache.delete(key);
        this.cache.set(key, hit);
        return { ...hit, cached: true };
      }
      for (let attempt = 0; ; attempt++) {
        try {
          await this.init(signal);
          const result = await this.search(position, fen.split(' ')[1], depth, multipv, signal, roots);
          this.cache.set(key, result);
          if (this.cache.size > 5000) this.cache.delete(this.cache.keys().next().value);
          return result;
        } catch (err) {
          this.shutdown();
          if (signal?.aborted) throw new Error('ABORTED');
          if (attempt) throw err;
        }
      }
    };
    const next = this.queue.then(run);
    this.queue = next.catch(() => {});
    return next;
  }

  async search(position, sideToMove, depth, multipv, signal, roots) {
    if (this.multipv !== multipv) {
      this.send(`setoption name MultiPV value ${multipv}`);
      await this.command('isready', l => l === 'readyok', signal);
      this.multipv = multipv;
    }
    this.send('position fen ' + position);
    const scores = new Map();
    let best;
    const restrict = roots.length ? ' searchmoves ' + roots.join(' ') : '';
    await this.command('go depth ' + depth + restrict, line => {
      if (line.startsWith('bestmove ')) {
        best = line.split(' ')[1];
        return true;
      }
      if (!line.startsWith('info ') || !line.includes(' pv ') || /\b(?:upper|lower)bound\b/.test(line)) return;
      const match = line.match(/\bdepth (\d+).*?\bmultipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)$/);
      if (!match || Number(match[1]) < depth) return;
      const [, d, rank, scoreType, score, pv] = match;
      const pvUci = pv.trim().split(/\s+/);
      scores.set(+rank, { rank: +rank, depth: +d, scoreType,
        score: Number(score) * (sideToMove === 'w' ? 1 : -1), moveUci: pvUci[0], pvUci });
    }, signal);
    const lines = [...scores.values()].sort((a,b) => a.rank - b.rank);
    if (lines.length !== multipv || !scores.has(1) || lines[0].moveUci !== best ||
        new Set(lines.map(l => l.moveUci)).size !== multipv ||
        (roots.length && lines.some(l => !roots.includes(l.moveUci)))) throw new Error('لم يصل تقييم مكتمل من المحرك.');
    return { engine: this.engineName, depth: lines[0].depth, sideToMove, lines };
  }
}

module.exports = { StockfishEngine };
