#!/bin/sh
set -eu
pkg=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec dsh plugin --profile "${1:-desktop}" add "$pkg"
