#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAIN_CLASSES="$ROOT_DIR/build/classes/main"

rm -rf "$ROOT_DIR/build"
mkdir -p "$MAIN_CLASSES"

javac -d "$MAIN_CLASSES" $(find "$ROOT_DIR/src/main/java" -name "*.java" | sort)
java -cp "$MAIN_CLASSES" com.example.crud.App
