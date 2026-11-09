const fs = require('fs');
const path = require('path');

const indexPath = path.resolve(__dirname, '../index.html');
let content = fs.readFileSync(indexPath, 'utf8');

console.log('[Patch] Loaded index.html, size:', content.length);

// 1. FIX DIRECT SAVE / OVERWRITE WITHOUT "SAVE AS" DIALOG
// We ensure Electron native save and FileSystemFileHandle are prioritized FIRST before showSaveFilePicker
const oldDirectSaveBlock = `          // 0. CEF NATIVE EMBEDDED CHROMIUM ZERO-DIALOG DIRECT DISK OVERWRITE (HIGHEST PRIORITY)`;
if (content.includes(oldDirectSaveBlock)) {
  const electronDirectSaveInjection = `          // 0. ELECTRON NATIVE DIRECT OVERWRITE (HIGHEST PRIORITY - ZERO DIALOG)
          if (window.electronAPI && typeof window.electronAPI.savePdfFile === 'function') {
            const rawArrayBuf = rawArrayBuffer || (pdf ? pdf.output('arraybuffer') : (uint8 ? uint8.buffer : null));
            let targetSavePath = (activeDoc && activeDoc.nativeFilePath) || window.currentNativeFilePath;
            if (!targetSavePath) {
              const res = await window.electronAPI.showSaveDialog(fileName);
              if (res.canceled || !res.filePath) {
                showToast('Save cancelled');
                return;
              }
              targetSavePath = res.filePath;
              window.currentNativeFilePath = targetSavePath;
              if (activeDoc) activeDoc.nativeFilePath = targetSavePath;
            }
            const saveRes = await window.electronAPI.savePdfFile(targetSavePath, rawArrayBuf);
            if (saveRes.success) {
              const displayTime = new Date().toLocaleTimeString();
              showToast(\`💾 Directly Overwritten & Saved: \${saveRes.name || fileName} [\${displayTime}]\`);
              return;
            } else {
              throw new Error(saveRes.error || 'Electron native save failed');
            }
          }
` + oldDirectSaveBlock;

  content = content.replace(oldDirectSaveBlock, electronDirectSaveInjection);
  console.log('[Patch] Injected Electron native direct overwrite priority');
}

// 2. PERSISTENT HIGHLIGHT TOOLS (Do not auto-reset to Select)
// In highlight_area creation, remove the automatic `setMode('select', ...)`
const oldHlAreaReset = `showToast("Highlight area created!");\n                    setMode('select', document.getElementById('btnSelectMode'));`;
const newHlAreaReset = `showToast("Highlight area created! (Hl-Area stays active)");`;
if (content.includes(oldHlAreaReset)) {
  content = content.replace(oldHlAreaReset, newHlAreaReset);
  console.log('[Patch] Fixed highlight_area to remain persistent');
} else {
  // Check with CRLF or single line
  const oldHlAreaReset2 = `showToast("Highlight area created!");\r\n                    setMode('select', document.getElementById('btnSelectMode'));`;
  if (content.includes(oldHlAreaReset2)) {
    content = content.replace(oldHlAreaReset2, newHlAreaReset);
    console.log('[Patch] Fixed highlight_area to remain persistent (CRLF)');
  }
}

// 3. AUTO-SHIFT FOR FREEHAND HIGHLIGHTER
// In drawing logic, when mode is 'free_highlighter', force isShift = true
const oldShiftCheck = `activeDrawingSession.isShift = e.shiftKey;`;
const newShiftCheck = `activeDrawingSession.isShift = (cMode === 'free_highlighter') ? true : e.shiftKey;`;
if (content.includes(oldShiftCheck)) {
  content = content.replaceAll(oldShiftCheck, newShiftCheck);
  console.log('[Patch] Applied auto-shift for freehand highlighter on pointermove');
}

const oldShiftUpCheck = `const isShift = (activeDrawingSession && activeDrawingSession.isShift) || e.shiftKey;`;
const newShiftUpCheck = `const isShift = (cMode === 'free_highlighter') ? true : ((activeDrawingSession && activeDrawingSession.isShift) || e.shiftKey);`;
if (content.includes(oldShiftUpCheck)) {
  content = content.replaceAll(oldShiftUpCheck, newShiftUpCheck);
  console.log('[Patch] Applied auto-shift for freehand highlighter on pointerup');
}

// In pointerdown, ensure freehand highlighter starts straight
const oldPointerDownCheck = `if (cMode === 'pen' || cMode === 'draw' || cMode === 'free_highlighter') {\n                    if (!e.shiftKey) {\n                        dCtx.beginPath();\n                        dCtx.moveTo(sX, sY);\n                    }\n                }`;
const newPointerDownCheck = `if (cMode === 'pen' || cMode === 'draw') {\n                    if (!e.shiftKey) {\n                        dCtx.beginPath();\n                        dCtx.moveTo(sX, sY);\n                    }\n                }`;
if (content.includes(oldPointerDownCheck)) {
  content = content.replace(oldPointerDownCheck, newPointerDownCheck);
  console.log('[Patch] Applied pointerdown bypass for freehand highlighter auto-shift');
}

// 4. FIX FORMULA SPACING IN KATEX PREPROCESSOR
const oldFormulaSpaceRegex = `            // Ensure comfortable spacing around LaTeX math delimiters so adjacent words do not stick to formulas
            // Before opening delimiter: add space if preceded by word character
            html = html.replace(/([^\\s>])\\s*(\\\\(|\\\\\\[|\\$\\$?)/g, '$1 $2');
            // After closing delimiter: add space if followed by word character (not punctuation)
            html = html.replace(/(\\\\\\)|\\\\\\]|\\$\\$?)\\s*([^\\s<.,;:!?\\)])/g, '$1 $2');`;

const newFormulaSpaceRegex = `            // Clean up unnatural spaces inside parentheses around math tokens (e.g. ( N ), ( Nx ))
            html = html.replace(/\\(\\s+(\\\\(|\\\\\\[|\\$\\$?)/g, '($1');
            html = html.replace(/(\\\\\\)|\\\\\\]|\\$\\$?)\\s+\\)/g, '$1)');
            html = html.replace(/\\[\\s+(\\\\(|\\\\\\[|\\$\\$?)/g, '[$1');
            html = html.replace(/(\\\\\\)|\\\\\\]|\\$\\$?)\\s+\\]/g, '$1]');`;

if (content.includes(oldFormulaSpaceRegex)) {
  content = content.replace(oldFormulaSpaceRegex, newFormulaSpaceRegex);
  console.log('[Patch] Replaced formula spacing regex with tight parenthesis trimming');
} else {
  // Try CRLF version
  const oldFormulaSpaceRegexCRLF = oldFormulaSpaceRegex.replace(/\n/g, '\r\n');
  if (content.includes(oldFormulaSpaceRegexCRLF)) {
    content = content.replace(oldFormulaSpaceRegexCRLF, newFormulaSpaceRegex.replace(/\n/g, '\r\n'));
    console.log('[Patch] Replaced formula spacing regex with tight parenthesis trimming (CRLF)');
  }
}

// 5. CUSTOM TOOLTIP SYSTEM (MATCHING image_7019eca7.png)
// Light mode: light background, dark text, subtle border
// Dark mode: #181a1b, white text, subtle border, rounded pill/card
// Displays action name + user's shortcut badge!
// Removes browser default title attribute so native tooltip never appears!
const tooltipSystemCode = `
    <!-- ULTRA-SLEEK MODERN M3 CUSTOM TOOLTIP SYSTEM (MATCHING USER SCREENSHOT) -->
    <div id="amCustomTooltip" class="am-custom-tooltip" style="display:none; position:fixed; z-index:9999999; pointer-events:none; border-radius:8px; padding:6px 10px; font-size:12px; font-weight:600; line-height:1.2; box-shadow:0 8px 24px rgba(0,0,0,0.35); transition:opacity 0.12s ease, transform 0.12s ease; opacity:0; transform:translateY(4px); white-space:nowrap;">
        <span id="amTooltipLabel"></span>
        <kbd id="amTooltipShortcut" style="display:none; margin-left:8px; padding:2px 6px; font-size:10px; font-weight:700; border-radius:4px; font-family:inherit; letter-spacing:0.5px;"></kbd>
    </div>

    <style>
        /* Light mode tooltip */
        :root[data-mode="light"] #amCustomTooltip,
        html:not([data-mode="dark"]) #amCustomTooltip {
            background: #ffffff !important;
            color: #111827 !important;
            border: 1px solid rgba(0, 0, 0, 0.12) !important;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15) !important;
        }
        :root[data-mode="light"] #amTooltipShortcut,
        html:not([data-mode="dark"]) #amTooltipShortcut {
            background: #f3f4f6 !important;
            color: #374151 !important;
            border: 1px solid #e5e7eb !important;
        }

        /* Dark mode tooltip (Matching #181a1b) */
        :root[data-mode="dark"] #amCustomTooltip,
        html[data-mode="dark"] #amCustomTooltip,
        body.dark-mode #amCustomTooltip {
            background: #181a1b !important;
            color: #f9fafb !important;
            border: 1px solid rgba(255, 255, 255, 0.14) !important;
            box-shadow: 0 6px 22px rgba(0, 0, 0, 0.5) !important;
        }
        :root[data-mode="dark"] #amTooltipShortcut,
        html[data-mode="dark"] #amTooltipShortcut,
        body.dark-mode #amTooltipShortcut {
            background: rgba(255, 255, 255, 0.12) !important;
            color: #e5e7eb !important;
            border: 1px solid rgba(255, 255, 255, 0.18) !important;
        }
    </style>

    <script>
    (function initCustomTooltipEngine() {
        const tooltipEl = document.getElementById('amCustomTooltip');
        const labelEl = document.getElementById('amTooltipLabel');
        const shortcutEl = document.getElementById('amTooltipShortcut');
        let hoverTimer = null;
        let activeTarget = null;

        // Default shortcut associations
        const DEFAULT_SHORTCUT_MAP = {
            'btnSavePDF': 'Ctrl+S',
            'btnUndo': 'Ctrl+Z',
            'btnRedo': 'Ctrl+Y',
            'btnSelectMode': 'V',
            'btnDrawTool': 'P',
            'btnHlTool': 'Shift+H',
            'btnMultiDoc': 'M',
            'btnSettings': 'Ctrl+,',
            'btnAdjustWidth': 'W',
            'btnNextPage': 'PageDown',
            'btnPrevPage': 'PageUp'
        };

        function getShortcutForElement(el) {
            if (!el) return '';
            // Check element id
            if (el.id && DEFAULT_SHORTCUT_MAP[el.id]) {
                // If user customized this shortcut, check window.customShortcutsStore
                if (window.customShortcutsStore && window.customShortcutsStore[el.id]) {
                    return window.customShortcutsStore[el.id];
                }
                return DEFAULT_SHORTCUT_MAP[el.id];
            }
            // Check data-shortcut
            if (el.dataset && el.dataset.shortcut) return el.dataset.shortcut;
            // Parse from title if contains parens e.g. "Save (Ctrl+S)"
            const rawTitle = el.getAttribute('data-original-title') || '';
            const match = rawTitle.match(/\\((Ctrl\\+[A-Z0-9,]|Cmd\\+[A-Z0-9,]|Alt\\+[A-Z0-9]|Shift\\+[A-Z0-9]|[A-Z]|PageDown|PageUp)\\)/i);
            if (match) return match[1];
            return '';
        }

        // Global delegate for tooltip hover
        document.addEventListener('mouseover', function(e) {
            const target = e.target.closest('[title], [data-tooltip], [data-original-title]');
            if (!target) return;

            // Strip native title immediately so OS native tooltip never shows!
            if (target.hasAttribute('title')) {
                const titleVal = target.getAttribute('title');
                target.setAttribute('data-original-title', titleVal);
                target.removeAttribute('title');
            }

            const text = target.getAttribute('data-tooltip') || target.getAttribute('data-original-title');
            if (!text || !text.trim()) return;

            activeTarget = target;
            clearTimeout(hoverTimer);

            hoverTimer = setTimeout(() => {
                if (activeTarget !== target) return;

                // Extract label (clean off shortcut in parens if present)
                let cleanText = text.replace(/\\s*\\((Ctrl\\+[A-Z0-9,]|Cmd\\+[A-Z0-9,]|Alt\\+[A-Z0-9]|Shift\\+[A-Z0-9]|[A-Z]|PageDown|PageUp).*?\\)/i, '').trim();
                const shortcut = getShortcutForElement(target);

                labelEl.textContent = cleanText;
                if (shortcut) {
                    shortcutEl.textContent = shortcut;
                    shortcutEl.style.display = 'inline-block';
                } else {
                    shortcutEl.style.display = 'none';
                }

                // Position tooltip below element centered
                const rect = target.getBoundingClientRect();
                tooltipEl.style.display = 'flex';
                tooltipEl.style.alignItems = 'center';

                const tooltipWidth = tooltipEl.offsetWidth;
                const tooltipHeight = tooltipEl.offsetHeight;

                let left = rect.left + (rect.width / 2) - (tooltipWidth / 2);
                let top = rect.bottom + 8;

                // Keep inside screen bounds
                if (left < 10) left = 10;
                if (left + tooltipWidth > window.innerWidth - 10) {
                    left = window.innerWidth - tooltipWidth - 10;
                }
                if (top + tooltipHeight > window.innerHeight - 10) {
                    top = rect.top - tooltipHeight - 8; // flip above
                }

                tooltipEl.style.left = left + 'px';
                tooltipEl.style.top = top + 'px';
                tooltipEl.style.opacity = '1';
                tooltipEl.style.transform = 'translateY(0)';
            }, 180);
        }, true);

        document.addEventListener('mouseout', function(e) {
            const target = e.target.closest('[data-original-title], [data-tooltip]');
            if (target && activeTarget === target) {
                clearTimeout(hoverTimer);
                activeTarget = null;
                tooltipEl.style.opacity = '0';
                tooltipEl.style.transform = 'translateY(4px)';
                setTimeout(() => {
                    if (!activeTarget) tooltipEl.style.display = 'none';
                }, 120);
            }
        }, true);

        // Hide tooltip on click / scroll / pointerdown
        window.addEventListener('pointerdown', () => {
            clearTimeout(hoverTimer);
            activeTarget = null;
            tooltipEl.style.opacity = '0';
            tooltipEl.style.display = 'none';
        }, true);

        window.addEventListener('scroll', () => {
            clearTimeout(hoverTimer);
            activeTarget = null;
            tooltipEl.style.opacity = '0';
            tooltipEl.style.display = 'none';
        }, true);
    })();
    </script>
`;

if (!content.includes('id="amCustomTooltip"')) {
  // Insert before </body>
  content = content.replace('</body>', tooltipSystemCode + '\n</body>');
  console.log('[Patch] Injected Ultra-Sleek Modern Custom Tooltip System');
}

fs.writeFileSync(indexPath, content, 'utf8');
console.log('[Patch] Successfully wrote updated index.html');
