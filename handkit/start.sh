#!/bin/sh
# Opens Hand Kit on a Mac or a Linux computer:  sh start.sh
cd "$(dirname "$0")" || exit 1
if command -v node >/dev/null 2>&1; then exec node tools/serve.mjs 8377; fi
exec python3 tools/serve.py 8377
