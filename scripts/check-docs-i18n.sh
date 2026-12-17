#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ERRORS=0

check_pair() {
    local en_file="$1"
    local pt_file="${en_file%.md}.pt-BR.md"
    if [[ ! -f "$pt_file" ]]; then
        echo "❌ Missing PT-BR translation for: ${en_file#$ROOT_DIR/}" >&2
        ERRORS=$((ERRORS + 1))
    fi
}

check_reverse_pair() {
    local pt_file="$1"
    local en_file="${pt_file%.pt-BR.md}.md"
    if [[ ! -f "$en_file" ]]; then
        echo "❌ Missing English base doc for: ${pt_file#$ROOT_DIR/}" >&2
        ERRORS=$((ERRORS + 1))
    fi
}

# 1. Check root README pair
check_pair "$ROOT_DIR/README.md"
check_reverse_pair "$ROOT_DIR/README.pt-BR.md"

# 2. Check Docs/ pairs
while IFS= read -r -d '' file; do
    if [[ "$file" == *.pt-BR.md ]]; then
        check_reverse_pair "$file"
    else
        check_pair "$file"
    fi
done < <(find "$ROOT_DIR/Docs" -type f -name "*.md" -print0 | sort -z)

if [[ "$ERRORS" -gt 0 ]]; then
    echo "❌ Bilingual documentation check failed with $ERRORS error(s)." >&2
    exit 1
fi

echo "✅ Bilingual documentation check passed (all EN and PT-BR pairs present)."
