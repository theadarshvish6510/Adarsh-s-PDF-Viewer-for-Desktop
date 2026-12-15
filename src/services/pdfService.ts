import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb } from 'pdf-lib';
import { PageAnnotationState } from '../types';

// Set up worker source
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '2.16.105'}/pdf.worker.min.js`;
}

export class PdfService {
  async loadDocument(data: Uint8Array | ArrayBuffer): Promise<pdfjsLib.PDFDocumentProxy> {
    const loadingTask = pdfjsLib.getDocument({
      data: data instanceof Uint8Array ? data : new Uint8Array(data),
      cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/cmaps/',
      cMapPacked: true
    });
    return loadingTask.promise;
  }

  async renderPageToCanvas(
    page: pdfjsLib.PDFPageProxy,
    canvas: HTMLCanvasElement,
    scale: number,
    rotation: number = 0,
    onRenderTask?: (task: pdfjsLib.RenderTask) => void
  ): Promise<{ width: number; height: number }> {
    const totalRotation = ((page.rotate || 0) + rotation) % 360;
    const viewport = page.getViewport({ scale, rotation: totalRotation });
    const cssWidth = Math.max(1, Math.floor(viewport.width));
    const cssHeight = Math.max(1, Math.floor(viewport.height));

    // Cap DPR and total backing-store pixels (12MP) to prevent GPU OOM / blank canvas crashes
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const maxCanvasPixels = 12_000_000;
    if (cssWidth * dpr * cssHeight * dpr > maxCanvasPixels) {
      dpr = Math.max(1, Math.sqrt(maxCanvasPixels / (cssWidth * cssHeight)));
    }

    canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
    canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not get 2d canvas context');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
      canvasContext: ctx,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
      viewport: viewport
    };

    const task = page.render(renderContext);
    if (onRenderTask) onRenderTask(task);
    await task.promise;

    return { width: cssWidth, height: cssHeight };
  }

  async extractTextContent(page: pdfjsLib.PDFPageProxy) {
    try {
      return await page.getTextContent();
    } catch (e) {
      console.warn('Text extraction error:', e);
      return { items: [] };
    }
  }

  async exportAnnotatedPdf(
    originalPdfBytes: Uint8Array,
    pageStates: Record<number, PageAnnotationState>,
    pageDimensions: Record<number, { width: number; height: number }>
  ): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.load(originalPdfBytes);
    const pages = pdfDoc.getPages();

    for (let i = 0; i < pages.length; i++) {
      const pageNum = i + 1;
      const state = pageStates[pageNum];
      if (!state) continue;

      const page = pages[i];
      const { width: pageWidth, height: pageHeight } = page.getSize();
      const dims = pageDimensions[pageNum] || { width: pageWidth, height: pageHeight };
      const scaleX = pageWidth / (dims.width || pageWidth);
      const scaleY = pageHeight / (dims.height || pageHeight);

      // Draw vector strokes
      if (state.strokes && state.strokes.length > 0) {
        for (const stroke of state.strokes) {
          if (stroke.points.length < 2) continue;
          const strokeColor = this.hexToRgb(stroke.color);
          const opacity = stroke.tool === 'highlighter' ? 0.35 : (stroke.opacity || 1);

          for (let p = 0; p < stroke.points.length - 1; p++) {
            const p1 = stroke.points[p];
            const p2 = stroke.points[p + 1];

            // Invert Y coordinate for PDF coordinate space (0,0 is bottom-left)
            const x1 = p1.x * scaleX;
            const y1 = pageHeight - (p1.y * scaleY);
            const x2 = p2.x * scaleX;
            const y2 = pageHeight - (p2.y * scaleY);

            page.drawLine({
              start: { x: x1, y: y1 },
              end: { x: x2, y: y2 },
              thickness: stroke.width * scaleX,
              color: rgb(strokeColor.r, strokeColor.g, strokeColor.b),
              opacity
            });
          }
        }
      }

      // Draw Annotations (text, shapes, callouts, notes, highlights, tables, neet_box, whiteout, images)
      if (state.annotations && state.annotations.length > 0) {
        for (const anno of state.annotations) {
          const x = anno.x * scaleX;
          const y = pageHeight - ((anno.y + anno.height) * scaleY);
          const w = anno.width * scaleX;
          const h = anno.height * scaleY;

          if (anno.type === 'text') {
            const textColor = this.hexToRgb(anno.color || '#000000');
            page.drawText(anno.text || '', {
              x: x + 4,
              y: y + Math.max(4, h - (anno.fontSize || 14) * scaleY - 4),
              size: (anno.fontSize || 14) * scaleY,
              color: rgb(textColor.r, textColor.g, textColor.b)
            });
          } else if (anno.type === 'shape') {
            const stroke = this.hexToRgb(anno.strokeColor || '#ff0000');
            if (anno.shape === 'rectangle' || anno.shape === 'star') {
              page.drawRectangle({
                x,
                y,
                width: w,
                height: h,
                borderColor: rgb(stroke.r, stroke.g, stroke.b),
                borderWidth: (anno.strokeWidth || 2) * scaleX
              });
            } else if (anno.shape === 'circle') {
              page.drawEllipse({
                x: x + w / 2,
                y: y + h / 2,
                xScale: w / 2,
                yScale: h / 2,
                borderColor: rgb(stroke.r, stroke.g, stroke.b),
                borderWidth: (anno.strokeWidth || 2) * scaleX
              });
            } else if (anno.shape === 'line' || anno.shape === 'arrow') {
              page.drawLine({
                start: { x, y: y + h },
                end: { x: x + w, y },
                thickness: (anno.strokeWidth || 2) * scaleX,
                color: rgb(stroke.r, stroke.g, stroke.b)
              });
            }
          } else if (anno.type === 'note' || anno.type === 'callout') {
            page.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(1, 0.96, 0.6),
              borderColor: rgb(0.9, 0.8, 0.2),
              borderWidth: 1
            });
            page.drawText(anno.text || '', {
              x: x + 6,
              y: y + h - 16 * scaleY,
              size: 10 * scaleY,
              color: rgb(0.1, 0.1, 0.1)
            });
          } else if (anno.type === 'highlight_area' || anno.type === 'text_highlight') {
            const hlRgb = this.hexToRgb(anno.color || '#ffeb3b');
            page.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(hlRgb.r, hlRgb.g, hlRgb.b),
              opacity: 0.38
            });
          } else if (anno.type === 'whiteout') {
            page.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(1, 1, 1)
            });
          } else if (anno.type === 'neet_box') {
            const hdr = this.hexToRgb(anno.headerColor || '#ef4444');
            page.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(1, 1, 1),
              borderColor: rgb(hdr.r, hdr.g, hdr.b),
              borderWidth: 1.5
            });
            page.drawText(`${anno.boxType}: ${anno.title || ''}`, {
              x: x + 6,
              y: y + h - 14 * scaleY,
              size: 10 * scaleY,
              color: rgb(hdr.r, hdr.g, hdr.b)
            });
            page.drawText(anno.content || '', {
              x: x + 6,
              y: y + h - 30 * scaleY,
              size: 9 * scaleY,
              color: rgb(0.15, 0.15, 0.15)
            });
          } else if (anno.type === 'table') {
            page.drawRectangle({
              x,
              y,
              width: w,
              height: h,
              color: rgb(0.98, 0.98, 0.99),
              borderColor: rgb(0.5, 0.2, 0.8),
              borderWidth: 1
            });
            const rows = Math.max(1, anno.rows || anno.data.length || 1);
            const cols = Math.max(1, anno.cols || (anno.data[0]?.length ?? 1));
            const cellW = w / cols;
            const cellH = h / rows;
            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                const cellText = anno.data[r]?.[c] || '';
                const cx = x + c * cellW;
                const cy = y + h - (r + 1) * cellH;
                page.drawRectangle({
                  x: cx,
                  y: cy,
                  width: cellW,
                  height: cellH,
                  borderColor: rgb(0.8, 0.8, 0.85),
                  borderWidth: 0.5
                });
                if (cellText) {
                  page.drawText(cellText.slice(0, 24), {
                    x: cx + 4,
                    y: cy + Math.max(4, cellH / 2 - 4),
                    size: 8 * scaleY,
                    color: rgb(0.1, 0.1, 0.1)
                  });
                }
              }
            }
          } else if (anno.type === 'image' && anno.src) {
            try {
              if (anno.src.startsWith('data:image/png')) {
                const embedded = await pdfDoc.embedPng(anno.src);
                page.drawImage(embedded, { x, y, width: w, height: h });
              } else if (anno.src.startsWith('data:image/jpeg') || anno.src.startsWith('data:image/jpg')) {
                const embedded = await pdfDoc.embedJpg(anno.src);
                page.drawImage(embedded, { x, y, width: w, height: h });
              }
            } catch (imgErr) {
              console.warn('Could not embed image annotation in export:', imgErr);
            }
          }
        }
      }
    }

    return await pdfDoc.save();
  }

  private hexToRgb(colorStr: string): { r: number; g: number; b: number } {
    if (!colorStr || typeof colorStr !== 'string') {
      return { r: 0, g: 0, b: 0 };
    }
    const trimmed = colorStr.trim();

    // Handle rgb(...) and rgba(...) formats (e.g. highlight_area annotations)
    const rgbaMatch = trimmed.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (rgbaMatch) {
      const clamp01 = (v: number) => Math.min(1, Math.max(0, v / 255));
      return {
        r: clamp01(parseFloat(rgbaMatch[1]) || 0),
        g: clamp01(parseFloat(rgbaMatch[2]) || 0),
        b: clamp01(parseFloat(rgbaMatch[3]) || 0)
      };
    }

    const cleanHex = trimmed.replace('#', '');
    if (cleanHex.length === 3) {
      const r = parseInt(cleanHex[0] + cleanHex[0], 16);
      const g = parseInt(cleanHex[1] + cleanHex[1], 16);
      const b = parseInt(cleanHex[2] + cleanHex[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r: r / 255, g: g / 255, b: b / 255 };
      }
    }
    if (cleanHex.length >= 6) {
      const num = parseInt(cleanHex.slice(0, 6), 16);
      if (!Number.isNaN(num)) {
        return {
          r: ((num >> 16) & 255) / 255,
          g: ((num >> 8) & 255) / 255,
          b: (num & 255) / 255
        };
      }
    }
    return { r: 0, g: 0, b: 0 };
  }
}

export const pdfService = new PdfService();
