const fs = require('fs');
const path = require('path');

// Remove dist directory if it exists
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  fs.rmSync(distPath, { recursive: true, force: true });
  console.log('Removed existing dist directory');
}

// Copy .next to dist
const nextPath = path.join(__dirname, '..', '.next');
fs.cpSync(nextPath, distPath, { recursive: true });
console.log('Copied .next to dist successfully');
