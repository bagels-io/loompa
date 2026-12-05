#!/usr/bin/env bash
# Starts the factory's worker in the cloud, after checking it can do the job. If anything is missing it waits instead
# of starting, so it never takes a build from loompa only to fail it.
set -uo pipefail
cd "$(dirname "$0")/.."

wait_forever() { echo "The worker is NOT running: $1"; exec sleep infinity; }
[ -n "${LOOMPA_URL:-}" ] || wait_forever "set LOOMPA_URL (for example https://loompa.bagels.io)."
[ -n "${FACTORY_TOKEN:-}" ] || wait_forever "set FACTORY_TOKEN to the same value as loompa's."
[ -n "${OPENAI_API_KEY:-}" ] || wait_forever "set OPENAI_API_KEY."

# Every stage on OpenAI unless the host says otherwise, e.g. SOFTFAC_MODELS='{"default":"codex:gpt-5.4"}'.
[ -n "${SOFTFAC_MODELS:-}" ] || SOFTFAC_MODELS='{"default":"codex:gpt-5.4"}'
export SOFTFAC_MODELS
MODEL="$(node -e 'const m=JSON.parse(process.env.SOFTFAC_MODELS).default||""; console.log(m.replace(/^codex:/,"").replace(/@.*$/,""))')"
export CODEX_API_KEY="${CODEX_API_KEY:-$OPENAI_API_KEY}"

# One small call first: if the key or the model doesn't work, say why and take no builds.
echo "Checking that Codex can use model ${MODEL} with this key…"
echo 'Answer with the single word OK.' \
  | timeout 120 codex exec --json --skip-git-repo-check --ignore-user-config -m "$MODEL" -s read-only - > /tmp/codex-check.jsonl 2>&1
if ! grep -q '"turn.completed"' /tmp/codex-check.jsonl; then
  tail -5 /tmp/codex-check.jsonl
  wait_forever "Codex could not answer with model ${MODEL}. Check OPENAI_API_KEY and SOFTFAC_MODELS."
fi
echo "Codex answered. Starting the worker for ${LOOMPA_URL}."
exec node src/cli.ts worker --url "$LOOMPA_URL" --token "$FACTORY_TOKEN"
