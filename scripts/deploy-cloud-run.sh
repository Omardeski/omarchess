#!/usr/bin/env bash
# Run from Google Cloud Shell. Default: prepare and validate without deploying.
set -euo pipefail
case "${1:-}" in
  --deploy) publish=yes ;;
  --check|'') publish=no ;;
  *) echo "Usage: bash deploy-cloud-run.sh [--check|--deploy]" >&2; exit 2 ;;
esac
project=mimetic-pipe-s2b0k
region=europe-west2
service=chess-review
site=https://omarchess.cloud.run
revision=30e30964ea8fb813b2699e84b187995e6fac6989
target=("--project=$project" "--region=$region")
if [[ $publish == yes ]]; then
  previous=$(gcloud run services describe "$service" "${target[@]}" --format='value(status.latestReadyRevisionName)')
  [[ -n $previous ]] || { echo 'Existing service was not found.' >&2; exit 1; }
  echo "Current ready revision: $previous"
fi
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cd "$work"
git init -q source
git -C source fetch -q --depth=1 https://github.com/Omardeski/omarchess.git "$revision"
git -C source checkout -q --detach "$revision"
curl --retry 3 -fsSL https://github.com/official-stockfish/Stockfish/releases/download/sf_16/stockfish-ubuntu-x86-64.tar -o stockfish.tar
echo 'efca1c60ec11fd9628425f3ee40644ad1618535ddf881c16385a86f7fc9e0983  stockfish.tar' | sha256sum -c -
# Stage an allowlisted, self-contained source tree. Never upload the checkout,
# caller credentials, local development dependencies or deployment tooling.
mkdir -p app/bin
cp -R source/public app/
cp source/{package.json,package-lock.json,server.js,engine.js,classifier.js,openings.js,chesscom.js,pgn.js,verification.js} app/
tar -xOf stockfish.tar stockfish/stockfish-ubuntu-x86-64 >app/bin/stockfish
cd app
chmod 755 bin/stockfish
bin/stockfish quit
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
printf '.git/\n.env*\n' >.gcloudignore
gcloud meta list-files-for-upload >"$work/manifest"
grep -Fxq bin/stockfish "$work/manifest"
for file in node_modules/express/package.json node_modules/chess.js/dist/esm/chess.js public/summary.mjs; do
  grep -Fxq "$file" "$work/manifest" || { echo "Missing: $file" >&2; exit 1; }
done
node -e "require('express');require('chess.js');require('./verification')"
gcloud beta run deploy --help >"$work/flags"
grep -q -- '--no-build' "$work/flags"
echo "Verified Cloud Run source $revision"
if [[ $publish == no ]]; then exit 0; fi

# Keep existing IAM, service account, environment and scaling settings.
gcloud beta run deploy "$service" "${target[@]}" --source=. --cpu=1 --quiet \
  --no-build --run-upload --base-image=nodejs24 --command=npm --args=start
gcloud run services describe "$service" "${target[@]}" --format='yaml(status.latestReadyRevisionName,status.traffic)'
for attempt in {1..10}; do
  if curl -fsS --max-time 20 "$site/app.js?rev=$revision" -o "$work/app.js" &&
     cmp -s public/app.js "$work/app.js" &&
     curl -fsS --max-time 20 "$site/summary.mjs?rev=$revision" -o "$work/summary.mjs" &&
     cmp -s public/summary.mjs "$work/summary.mjs" &&
     curl -fsS --max-time 45 "$site/api/review" -H 'Content-Type: application/json' \
       -d '{"pgn":"1. f3 e5 2. g4 Qh4#","depth":10}' -o "$work/review" &&
     python3 - "$work/review" <<'PY'
import json,sys
with open(sys.argv[1]) as f:
    event = json.loads(f.read().strip().splitlines()[-1])
moves = event.get('moves', [])
if not (event.get('type') == 'complete' and event['engine'].startswith('Stockfish 16')
        and len(moves) == 4 and moves[2]['classification'] == 'blunder'
        and moves[2].get('verificationDepth',0) >= 15 and moves[-1]['evalText'] == '0-1'):
    sys.exit(1)
PY
  then
    echo "Verified $site with Stockfish 16"
    exit 0
  fi
  sleep 5
done
echo "Deployment returned but the public site did not pass verification. Check traffic and revision $previous." >&2
exit 1
