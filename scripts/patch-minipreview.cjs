const fs = require('fs');
const path = require('path');

const indexPath = path.resolve(__dirname, '../index.html');
let content = fs.readFileSync(indexPath, 'utf8');

console.log('[MiniPreview Patch] Loaded index.html, size:', content.length);

// 1. In initMiniPreviewEngine, prevent ResizeObserver from re-rendering and scaling the page on window resize!
const oldResizeObserver = `                miniPreviewResizeObserver = new ResizeObserver(() => {
                    if (isMiniPreviewModeActive && widget.style.display !== 'none') {
                        if (resizeTimer) clearTimeout(resizeTimer);
                        resizeTimer = setTimeout(() => {
                            renderMiniPreviewPage(currentMiniPreviewPage);
                        }, 60);
                    }
                });`;

const newResizeObserver = `                miniPreviewResizeObserver = new ResizeObserver(() => {
                    if (isMiniPreviewModeActive && widget.style.display !== 'none') {
                        // Window container resize NEVER resizes the page content inside!
                        // Only update viewport rectangle marker if visible
                        if (resizeTimer) clearTimeout(resizeTimer);
                        resizeTimer = setTimeout(() => {
                            if (typeof updateMiniPreviewViewportRect === 'function') {
                                updateMiniPreviewViewportRect(currentMiniPreviewPage);
                            }
                        }, 50);
                    }
                });`;

if (content.includes(oldResizeObserver)) {
  content = content.replace(oldResizeObserver, newResizeObserver);
  console.log('[MiniPreview Patch] Successfully prevented ResizeObserver from scaling page canvas');
} else {
  const oldResizeObserverCRLF = oldResizeObserver.replace(/\n/g, '\r\n');
  if (content.includes(oldResizeObserverCRLF)) {
    content = content.replace(oldResizeObserverCRLF, newResizeObserver.replace(/\n/g, '\r\n'));
    console.log('[MiniPreview Patch] Successfully prevented ResizeObserver from scaling page canvas (CRLF)');
  }
}

// 2. In renderMiniPreviewPage, use a fixed stable base width independent of widget container dimensions!
// Old:
// const availW = Math.max(60, (bodyEl ? bodyEl.clientWidth : 240) - 20);
// const availH = Math.max(60, (bodyEl ? bodyEl.clientHeight : 320) - 20);
const oldAvailCalc = `            const bodyEl = document.getElementById('miniPreviewBody');
            const availW = Math.max(60, (bodyEl ? bodyEl.clientWidth : 240) - 20);
            const availH = Math.max(60, (bodyEl ? bodyEl.clientHeight : 320) - 20);`;

const newAvailCalc = `            const bodyEl = document.getElementById('miniPreviewBody');
            // FIXED INDEPENDENT PAGE SIZE: Outer window resize NEVER stretches or shrinks the page content inside!
            const FIXED_MINI_BASE_WIDTH = 260;
            const availW = FIXED_MINI_BASE_WIDTH;
            const availH = Math.round(FIXED_MINI_BASE_WIDTH * 1.414);`;

if (content.includes(oldAvailCalc)) {
  content = content.replace(oldAvailCalc, newAvailCalc);
  console.log('[MiniPreview Patch] Successfully set constant independent base width for mini preview page');
} else {
  const oldAvailCalcCRLF = oldAvailCalc.replace(/\n/g, '\r\n');
  if (content.includes(oldAvailCalcCRLF)) {
    content = content.replace(oldAvailCalcCRLF, newAvailCalc.replace(/\n/g, '\r\n'));
    console.log('[MiniPreview Patch] Successfully set constant independent base width for mini preview page (CRLF)');
  }
}

// Also in Fast-Path 2 vector rendering, use fixed base scale so vector rendering doesn't scale with outer container
const oldVectorBaseScale = `const baseFitScale = Math.min(availW / unscaled.width, availH / unscaled.height);`;
const newVectorBaseScale = `const baseFitScale = FIXED_MINI_BASE_WIDTH / (unscaled.width || 600);`;

if (content.includes(oldVectorBaseScale)) {
  content = content.replace(oldVectorBaseScale, newVectorBaseScale);
  console.log('[MiniPreview Patch] Successfully stabilized vector base scale for mini preview');
}

fs.writeFileSync(indexPath, content, 'utf8');
console.log('[MiniPreview Patch] Done writing index.html');
