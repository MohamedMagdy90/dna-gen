const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('========================================');
console.log('BUILD SCRIPT STARTED');
console.log('Current directory:', __dirname);
console.log('========================================');

try {
  console.log('\n[1/3] Running Next.js build...');
  execSync('./node_modules/.bin/next build', { stdio: 'inherit', cwd: __dirname });
  console.log('[1/3] ✓ Next.js build completed');

  console.log('\n[2/3] Checking if .next directory exists...');
  const nextPath = path.join(__dirname, '.next');
  if (!fs.existsSync(nextPath)) {
    throw new Error('.next directory does not exist after build!');
  }
  console.log('[2/3] ✓ .next directory found:', nextPath);

  console.log('\n[3/3] Copying .next to dist directory...');
  const distPath = path.join(__dirname, 'dist');

  if (fs.existsSync(distPath)) {
    console.log('Removing existing dist directory...');
    fs.rmSync(distPath, { recursive: true, force: true });
  }

  fs.cpSync(nextPath, distPath, { recursive: true });
  console.log('[3/3] ✓ Copied .next to dist successfully');

  console.log('\n========================================');
  console.log('BUILD COMPLETE! dist directory created.');
  console.log('dist path:', distPath);
  console.log('dist exists:', fs.existsSync(distPath));
  console.log('========================================\n');
} catch (error) {
  console.error('\n========================================');
  console.error('BUILD FAILED!');
  console.error('Error:', error.message);
  console.error('Stack:', error.stack);
  console.error('========================================\n');
  process.exit(1);
}
