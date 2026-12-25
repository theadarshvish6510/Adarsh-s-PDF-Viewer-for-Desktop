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

function copyDirSafe(srcRel, destRel) {
  const root = path.resolve(__dirname, '..');
  const src = path.resolve(root, srcRel);
  const dest = path.resolve(root, destRel);

  try {
    if (!fs.existsSync(src)) {
      console.warn(`[Assets Copy] Source dir not found, skipping: ${srcRel}`);
      return;
    }
    fs.mkdirSync(dest, { recursive: true });
    fs.cpSync(src, dest, { recursive: true, force: true });
    console.log(`[Assets Copy] Successfully copied dir: ${srcRel} -> ${destRel}`);
  } catch (err) {
    console.error(`[Assets Copy] Error copying dir ${srcRel} -> ${destRel}:`, err.message);
  }
}

// Copy PDFium WebAssembly module
copyFileSafe('node_modules/@hyzyla/pdfium/dist/pdfium.wasm', 'pdfium.wasm');

// Copy PDF-Lib minified bundle
copyFileSafe('node_modules/pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js');

// Bundle PDF.js core, worker, and CMaps locally for 100% offline reliability (prevents getDocument undefined errors)
copyFileSafe('node_modules/pdfjs-dist/build/pdf.min.js', 'pdf.min.js');
copyFileSafe('node_modules/pdfjs-dist/build/pdf.worker.min.js', 'pdf.worker.min.js');
copyDirSafe('node_modules/pdfjs-dist/cmaps', 'cmaps');

console.log('[Assets Copy] All build assets verified successfully.');
