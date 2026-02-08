#!/bin/bash
set -e

echo "Copying .next to dist directory..."
rm -rf dist
cp -r .next dist
echo "Successfully copied .next to dist"
