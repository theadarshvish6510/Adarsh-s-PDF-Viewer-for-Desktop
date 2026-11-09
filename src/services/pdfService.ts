import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb } from 'pdf-lib';
import { PageAnnotationState } from '../types';

// Set up worker source
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.0.379'}/pdf.worker.min.mjs`;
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
    rotation: number = 0
  ): Promise<{ width: number; height: number }> {
    const viewport = page.getViewport({ scale, rotation });
    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not get 2d canvas context');

    ctx.save();
    ctx.scale(dpr, dpr);

    const renderContext = {
      canvasContext: ctx,
      viewport: viewport,
      canvas: canvas
    };

    await page.render(renderContext).promise;
    ctx.restore();

    return { width: viewport.width, height: viewport.height };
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
      const scaleX = pageWidth / dims.width;
      const scaleY = pageHeight / dims.height;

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

      // Draw Annotations (text, shapes, callouts, notes)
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
              y: y + 4,
              size: (anno.fontSize || 14) * scaleY,
              color: rgb(textColor.r, textColor.g, textColor.b)
            });
          } else if (anno.type === 'shape') {
            const stroke = this.hexToRgb(anno.strokeColor || '#ff0000');
            if (anno.shape === 'rectangle') {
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
            // Draw background rectangle for sticky note / callout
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
              y: y + h - 16,
              size: 10 * scaleY,
              color: rgb(0.1, 0.1, 0.1)
            });
          }
        }
      }
    }

    return await pdfDoc.save();
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const cleanHex = hex.replace('#', '');
    if (cleanHex.length === 3) {
      return {
        r: parseInt(cleanHex[0] + cleanHex[0], 16) / 255,
        g: parseInt(cleanHex[1] + cleanHex[1], 16) / 255,
        b: parseInt(cleanHex[2] + cleanHex[2], 16) / 255
      };
    }
    const num = parseInt(cleanHex, 16);
    return {
      r: ((num >> 16) & 255) / 255,
      g: ((num >> 8) & 255) / 255,
      b: (num & 255) / 255
    };
  }
}

export const pdfService = new PdfService();
