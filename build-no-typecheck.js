#!/usr/bin/env node
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('========================================');
console.log('Building Next.js application...');
console.log('========================================\n');

try {
  // Run next build
  console.log('Running next build...\n');
  execSync('npx next build', {
    stdio: 'inherit',
    cwd: __dirname,
    env: {
      ...process.env,
      NODE_ENV: 'production'
    }
  });

  console.log('\n✓ Build completed successfully!\n');
  console.log('Copying .next to dist...\n');

  const distPath = path.join(__dirname, 'dist');
  const nextPath = path.join(__dirname, '.next');

  if (fs.existsSync(distPath)) {
    fs.rmSync(distPath, { recursive: true, force: true });
  }

  fs.cpSync(nextPath, distPath, { recursive: true });
  console.log('✓ Successfully copied .next to dist\n');

  console.log('========================================');
  console.log('BUILD COMPLETE!');
  console.log('========================================\n');
} catch (error) {
  console.error('\n========================================');
  console.error('BUILD FAILED!');
  console.error('Error:', error.message);
  console.error('========================================\n');
  process.exit(1);
}
