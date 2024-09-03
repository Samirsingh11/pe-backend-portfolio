#!/bin/bash

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

if [ ! -f "$SCRIPT_DIR/.env" ]; then
    echo "Error: .env file not found in $SCRIPT_DIR"
    exit 1
fi

SCRIPTS_DIR="$SCRIPT_DIR/scripts"


if [ ! -d "$SCRIPTS_DIR" ]; then
    echo "Error: /scripts directory not found"
    exit 1
fi

find "$SCRIPTS_DIR" -type d -print0 | while IFS= read -r -d '' dir; do
    cp "$SCRIPT_DIR/.env" "$dir/.env"
    echo "Copied .env to $dir"
done

echo "Finished copying .env file to all subdirectories in /scripts/"