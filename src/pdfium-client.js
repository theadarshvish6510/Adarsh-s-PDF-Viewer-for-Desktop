import { PDFiumLibrary } from '@hyzyla/pdfium';

if (typeof window !== 'undefined') {
  window.PDFiumLibrary = PDFiumLibrary;
}

export { PDFiumLibrary };
