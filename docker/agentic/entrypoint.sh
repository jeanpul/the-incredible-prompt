#!/bin/sh
# Runs PROMPT.md once through Claude Code, in /app, with a fresh home directory.
# Arguments are passed through to `claude`. The JSON result goes to /tip/out.
set -eu

export HOME=/tmp/tip-home
mkdir -p "$HOME"
cd /app

claude "$@" < /tip/PROMPT.md > /tip/out/claude-result.json
