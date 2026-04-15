# Source this file from a shell inside the project root:
#
#   source scripts/activate.sh
#
# It exports ONCHAINOS_HOME so that every `onchainos` CLI invocation in this
# shell reads/writes state to ./.onchainos/ instead of the global ~/.onchainos/.
# The project's agent runtime and `pnpm agent:*` scripts already honor this
# via dotenv loading the .env file — this helper is for direct CLI use in the
# same shell (wallet status, wallet send, etc.).
#
# Safe to source multiple times; it's idempotent.

# Resolve project root = directory containing this file's parent.
_sp_script_dir="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
_sp_project_root="$(cd "$_sp_script_dir/.." && pwd)"

export ONCHAINOS_HOME="$_sp_project_root/.onchainos"
mkdir -p "$ONCHAINOS_HOME"
chmod 700 "$ONCHAINOS_HOME" 2>/dev/null || true

if [[ -n "$PS1" ]]; then
  echo "social-pulse: ONCHAINOS_HOME=$ONCHAINOS_HOME"
fi

unset _sp_script_dir _sp_project_root
