#!/bin/bash


SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"


SCRIPTS_DIR="$SCRIPT_DIR/scripts"

if [ ! -d "$SCRIPTS_DIR" ]; then
    echo "Error: scripts directory not found in $SCRIPT_DIR"
    exit 1
fi

safe_remove() {
    local dir="$1"
    find "$dir" -maxdepth 1 -type f \
        ! -name "main.ts" \
        ! -name "template.ts" \
        -delete -print
}

find "$SCRIPTS_DIR" -mindepth 1 -type d | while read -r dir; do
    if [ "$(basename "$dir")" != "not_to_ignore" ]; then
        echo "Cleaning directory: $dir"
        safe_remove "$dir"
    else
        echo "Skipping not_to_ignore directory: $dir"
    fi
done

echo "Cleanup completed."