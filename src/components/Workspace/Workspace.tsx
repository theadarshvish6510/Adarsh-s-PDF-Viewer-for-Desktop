import React, { useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PageItem } from './PageItem';
import {
  ToolMode,
  PageAnnotationState
} from '../../types';

interface WorkspaceProps {
  pdfDoc: PDFDocumentProxy | null;
  totalPages: number;
  scale: number;
  rotation: number;
  toolMode: ToolMode;
  penColor: string;
  penWidth: number;
  hlColor: string;
  hlWidth: number;
  pageStates: Record<number, PageAnnotationState>;
  onUpdatePageState: (pageNum: number, state: PageAnnotationState) => void;
  selectedAnnotationId: string | null;
  setSelectedAnnotationId: (id: string | null) => void;
  eyeCareTheme: string;
  onPageIntersect: (pageNum: number) => void;
  onTextActionToast: (msg: string) => void;
  onSnipComplete: (rect: { x: number; y: number; width: number; height: number }) => void;
  showScrollbars: boolean;
}

export const Workspace: React.FC<WorkspaceProps> = ({
  pdfDoc,
  totalPages,
  scale,
  rotation,
  toolMode,
  penColor,
  penWidth,
  hlColor,
  hlWidth,
  pageStates,
  onUpdatePageState,
  selectedAnnotationId,
  setSelectedAnnotationId,
  eyeCareTheme,
  onPageIntersect,
  onTextActionToast,
  onSnipComplete,
  showScrollbars
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Snip / Crop overlay state
  const [snipStart, setSnipStart] = useState<{ x: number; y: number } | null>(null);
  const [snipCurrent, setSnipCurrent] = useState<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (toolMode === 'snip') {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        setSnipStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        setSnipCurrent({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (toolMode === 'snip' && snipStart) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        setSnipCurrent({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    }
  };

  const handlePointerUp = () => {
    if (toolMode === 'snip' && snipStart && snipCurrent) {
      const x = Math.min(snipStart.x, snipCurrent.x);
      const y = Math.min(snipStart.y, snipCurrent.y);
      const width = Math.abs(snipCurrent.x - snipStart.x);
      const height = Math.abs(snipCurrent.y - snipStart.y);

      if (width > 20 && height > 20) {
        onSnipComplete({ x, y, width, height });
      }
      setSnipStart(null);
      setSnipCurrent(null);
    }
  };

  const pagesArray = useMemo(
    () => Array.from({ length: totalPages }, (_, i) => i + 1),
    [totalPages]
  );

  if (!pdfDoc) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
        <span className="material-symbols-rounded text-6xl text-[#F500FF]/40 mb-3 animate-pulse">
          description
        </span>
        <h2 className="text-xl font-bold text-white mb-2">No Document Open</h2>
        <p className="text-xs max-w-sm text-gray-400">
          Upload a PDF from your computer or select a document from the PDFs manager to get started.
        </p>
      </div>
    );
  }

  return (
    <main
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pt-24 pb-24 px-4 relative ${
        showScrollbars ? '' : '[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]'
      }`}
      style={{
        cursor: toolMode === 'snip' ? 'crosshair' : 'default',
        scrollBehavior: 'auto'
      }}
    >
      {/* Snip Selection Box */}
      {toolMode === 'snip' && snipStart && snipCurrent && (
        <div
          style={{
            position: 'absolute',
            left: `${Math.min(snipStart.x, snipCurrent.x)}px`,
            top: `${Math.min(snipStart.y, snipCurrent.y)}px`,
            width: `${Math.abs(snipCurrent.x - snipStart.x)}px`,
            height: `${Math.abs(snipCurrent.y - snipStart.y)}px`,
            pointerEvents: 'none'
          }}
          className="border-2 border-dashed border-[#00cec9] bg-[#00cec9]/15 z-50 rounded"
        />
      )}

      {/* Pages Container */}
      <div className="flex flex-col items-center">
        {pagesArray.map((pageNum) => (
          <PageItem
            key={pageNum}
            pageNumber={pageNum}
            pdfDoc={pdfDoc}
            scale={scale}
            rotation={rotation}
            toolMode={toolMode}
            penColor={penColor}
            penWidth={penWidth}
            hlColor={hlColor}
            hlWidth={hlWidth}
            pageState={pageStates[pageNum] || { strokes: [], annotations: [] }}
            onUpdatePageState={onUpdatePageState}
            selectedAnnotationId={selectedAnnotationId}
            setSelectedAnnotationId={setSelectedAnnotationId}
            eyeCareTheme={eyeCareTheme}
            onPageIntersect={onPageIntersect}
            onTextActionToast={onTextActionToast}
          />
        ))}
      </div>
    </main>
  );
};
