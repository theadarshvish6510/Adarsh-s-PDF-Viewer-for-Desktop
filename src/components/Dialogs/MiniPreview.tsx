import React, { useEffect, useRef } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface MiniPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  pdfDoc: PDFDocumentProxy | null;
  currentPage: number;
  onPageSelect: (page: number) => void;
}

export const MiniPreview: React.FC<MiniPreviewProps> = ({
  isOpen,
  onClose,
  pdfDoc,
  currentPage,
  onPageSelect
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isOpen || !pdfDoc || !canvasRef.current) return;

    let isCancelled = false;
    const renderMini = async () => {
      try {
        const page = await pdfDoc.getPage(currentPage);
        if (isCancelled || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: 0.3 });
        const canvas = canvasRef.current;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
      } catch (e) {
        console.warn('Mini preview render error:', e);
      }
    };

    renderMini();

    return () => {
      isCancelled = true;
    };
  }, [isOpen, pdfDoc, currentPage]);

  if (!isOpen) return null;

  return (
    <div className="fixed top-20 right-6 sm:right-80 z-50 w-56 bg-[#1A0E20]/95 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-3 select-none animate-popover">
      <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/10 text-xs font-bold text-white">
        <div className="flex items-center gap-1.5 text-teal-400">
          <span className="material-symbols-rounded text-base">preview</span>
          <span>Mini Preview (P.{currentPage})</span>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-secondary)] text-white flex items-center justify-center transition-all duration-300"
          title="Close"
        >
          <span className="material-symbols-rounded text-sm">close</span>
        </button>
      </div>

      <div className="bg-white/5 rounded-xl p-2 flex items-center justify-center border border-white/10 overflow-auto max-h-[360px]">
        <canvas ref={canvasRef} className="block rounded shadow flex-shrink-0" style={{ width: 'auto', height: 'auto', maxWidth: 'none', maxHeight: 'none' }} />
      </div>

      <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/10 text-[10px] text-gray-400 font-bold gap-1">
        <button
          onClick={() => onPageSelect(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-secondary)] text-white disabled:opacity-35 transition-all duration-300"
        >
          ◀ Prev
        </button>
        <span>Page {currentPage} of {pdfDoc?.numPages || 1}</span>
        <button
          onClick={() => onPageSelect(Math.min(pdfDoc?.numPages || 1, currentPage + 1))}
          disabled={!pdfDoc || currentPage >= pdfDoc.numPages}
          className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-secondary)] text-white disabled:opacity-35 transition-all duration-300"
        >
          Next ▶
        </button>
      </div>
    </div>
  );
};
