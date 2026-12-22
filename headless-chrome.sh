#!/bin/sh
# Keep AFM's CDP pipe and process lifetime intact; only hide its separate Chrome window.
set -eu
exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new "$@"
