#!/usr/bin/env bash
# Init each root with the backend disabled, then validate. No AWS credentials required.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

for dir in bootstrap envs/dev envs/prod; do
  echo "==> ${dir}"
  terraform -chdir="${root}/terraform/${dir}" init -backend=false -input=false -no-color
  terraform -chdir="${root}/terraform/${dir}" validate -no-color
done
