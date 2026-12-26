#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v npm >/dev/null && [[ -x .local/bin/npm ]]; then
  export PATH="$PWD/.local/bin:$PATH" npm_config_cache="$PWD/.local/cache"
fi
if ! command -v npm >/dev/null || ! command -v node >/dev/null; then
  echo '请先安装带 npm 的 Node.js 22.12 或更高版本。'
  exit 1
fi
[[ -x node_modules/.bin/vite ]] || npm ci
npm run dev
