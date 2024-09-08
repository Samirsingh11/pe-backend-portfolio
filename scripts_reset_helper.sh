#!/bin/bash

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
SCRIPTS_DIR="$SCRIPT_DIR/scripts"

if [ ! -d "$SCRIPTS_DIR" ]; then
    echo "Error: scripts directory not found in $SCRIPT_DIR"
    exit 1
fi

safe_remove() {
    local dir="$1"
    
    local temp_dir=$(mktemp -d)
    
    mv "$dir/main.ts" "$temp_dir/" 2>/dev/null
    mv "$dir/template.ts" "$temp_dir/" 2>/dev/null
    mv "$dir/not_to_ignore" "$temp_dir/" 2>/dev/null
    
    rm -rf "$dir"/*
    
    mv "$temp_dir"/* "$dir/" 2>/dev/null
    
    rmdir "$temp_dir"
    
    echo "Cleaned directory: $dir"
}

find "$SCRIPTS_DIR" -mindepth 1 -maxdepth 1 -type d | while read -r dir; do
    if [ "$(basename "$dir")" != "not_to_ignore" ]; then
        safe_remove "$dir"
    else
        echo "Skipping not_to_ignore directory: $dir"
    fi
done

echo "Cleanup completed."