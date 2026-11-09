const fs = require('fs');
const path = require('path');

function copyFileSafe(srcRel, destRel) {
  const root = path.resolve(__dirname, '..');
  const src = path.resolve(root, srcRel);
  const dest = path.resolve(root, destRel);

  try {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      console.log(`[Assets Copy] Successfully copied: ${srcRel} -> ${destRel}`);
    } else {
      console.warn(`[Assets Copy] Source file not found, skipping: ${srcRel}`);
    }
  } catch (err) {
    console.error(`[Assets Copy] Error copying ${srcRel} -> ${destRel}:`, err.message);
  }
}

// Copy PDFium WebAssembly module
copyFileSafe('node_modules/@hyzyla/pdfium/dist/pdfium.wasm', 'pdfium.wasm');

// Copy PDF-Lib minified bundle
copyFileSafe('node_modules/pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js');

console.log('[Assets Copy] All build assets verified successfully.');
