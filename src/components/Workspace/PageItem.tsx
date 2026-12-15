import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { pdfService } from '../../services/pdfService';
import { AnnotationItem } from './AnnotationItem';
import {
  ToolMode,
  DrawStroke,
  DrawPoint,
  PageAnnotationState,
  AnyAnnotation,
  StickyNoteItem
} from '../../types';

interface PageItemProps {
  pageNumber: number;
  pdfDoc: PDFDocumentProxy;
  scale: number;
  rotation: number;
  toolMode: ToolMode;
  penColor: string;
  penWidth: number;
  hlColor: string;
  hlWidth: number;
  pageState: PageAnnotationState;
  onUpdatePageState: (pageNum: number, state: PageAnnotationState) => void;
  selectedAnnotationId: string | null;
  setSelectedAnnotationId: (id: string | null) => void;
  eyeCareTheme: string;
  onPageIntersect: (pageNum: number) => void;
  onTextActionToast: (msg: string) => void;
}

export const PageItem: React.FC<PageItemProps> = ({
  pageNumber,
  pdfDoc,
  scale,
  rotation,
  toolMode,
  penColor,
  penWidth,
  hlColor,
  hlWidth,
  pageState,
  onUpdatePageState,
  selectedAnnotationId,
  setSelectedAnnotationId,
  eyeCareTheme,
  onPageIntersect,
  onTextActionToast
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);

  const renderTaskRef = useRef<{ cancel?: () => void } | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 3);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({ width: 600, height: 800 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentStroke, setCurrentStroke] = useState<DrawStroke | null>(null);

  // Text selection toolbar state
  const [selectedText, setSelectedText] = useState('');
  const [textMenuPos, setTextMenuPos] = useState<{ x: number; y: number } | null>(null);

  // Area highlight drag state
  const [dragStartPos, setDragStartPos] = useState<DrawPoint | null>(null);

  // Lazy visibility observer so only nearby pages render and distant canvases release VRAM
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const lazyObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      { rootMargin: '1000px 0px 1000px 0px', threshold: 0 }
    );

    lazyObserver.observe(el);
    return () => lazyObserver.disconnect();
  }, []);

  // Render PDF page to canvas ONLY when near viewport, with full RenderTask cancellation
  useEffect(() => {
    let isCancelled = false;

    if (!isNearViewport) {
      if (renderTaskRef.current?.cancel) {
        try { renderTaskRef.current.cancel(); } catch {}
        renderTaskRef.current = null;
      }
      if (pdfCanvasRef.current && pdfCanvasRef.current.width > 0) {
        pdfCanvasRef.current.width = 0;
        pdfCanvasRef.current.height = 0;
      }
      return;
    }

    const render = async () => {
      try {
        const page: PDFPageProxy = await pdfDoc.getPage(pageNumber);
        if (isCancelled || !pdfCanvasRef.current) return;

        const dims = await pdfService.renderPageToCanvas(
          page,
          pdfCanvasRef.current,
          scale,
          rotation,
          (task) => {
            renderTaskRef.current = task;
          }
        );
        if (!isCancelled) {
          setPageSize(dims);
          if (drawCanvasRef.current) {
            drawCanvasRef.current.width = dims.width;
            drawCanvasRef.current.height = dims.height;
            drawCanvasRef.current.style.width = `${dims.width}px`;
            drawCanvasRef.current.style.height = `${dims.height}px`;
            redrawStrokes(pageState.strokes, dims.width, dims.height);
          }
        }
      } catch (e: any) {
        if (e?.name === 'RenderingCancelledException' || String(e?.message || '').includes('Rendering cancelled')) {
          return;
        }
        console.warn(`Render error page ${pageNumber}:`, e);
      } finally {
        renderTaskRef.current = null;
      }
    };

    render();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current?.cancel) {
        try { renderTaskRef.current.cancel(); } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, scale, rotation, isNearViewport]);

  // Redraw strokes when pageState changes
  useEffect(() => {
    if (isNearViewport && drawCanvasRef.current && pageSize.width > 0) {
      redrawStrokes(pageState.strokes, pageSize.width, pageSize.height);
    }
  }, [pageState.strokes, pageSize, isNearViewport]);

  // Observer for active page tracking
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onPageIntersect(pageNumber);
          }
        });
      },
      { threshold: [0.45] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onPageIntersect]);

  // Helper to redraw all strokes onto drawCanvas
  const redrawStrokes = (strokes: DrawStroke[], w: number, h: number) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.35 : (stroke.opacity || 1);

      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    });
  };

  // Helper to erase strokes near (x, y)
  const eraseStrokeAt = (x: number, y: number) => {
    const threshold = 16;
    const remaining = pageState.strokes.filter((stroke) => {
      return !stroke.points.some((pt) => Math.hypot(pt.x - x, pt.y - y) <= threshold);
    });
    if (remaining.length !== pageState.strokes.length) {
      onUpdatePageState(pageNumber, {
        ...pageState,
        strokes: remaining
      });
    }
  };

  // Pointer events on the drawing canvas
  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = drawCanvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (toolMode === 'pen' || toolMode === 'free_highlighter') {
      setIsDrawing(true);
      const isHl = toolMode === 'free_highlighter';
      const newStroke: DrawStroke = {
        id: `stroke_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        tool: isHl ? 'highlighter' : 'pen',
        color: isHl ? hlColor : penColor,
        width: isHl ? hlWidth : penWidth,
        opacity: isHl ? 0.35 : 1,
        points: [{ x, y }]
      };
      setCurrentStroke(newStroke);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else if (toolMode === 'eraser') {
      setIsDrawing(true);
      eraseStrokeAt(x, y);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else if (toolMode === 'highlight_area' || toolMode === 'whiteout') {
      setDragStartPos({ x, y });
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else {
      setSelectedAnnotationId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = drawCanvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDrawing && toolMode === 'eraser') {
      eraseStrokeAt(x, y);
      return;
    }

    if (isDrawing && currentStroke) {
      const updatedStroke = {
        ...currentStroke,
        points: [...currentStroke.points, { x, y }]
      };
      setCurrentStroke(updatedStroke);

      // Live draw immediate segment
      const ctx = drawCanvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.strokeStyle = updatedStroke.color;
        ctx.lineWidth = updatedStroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = updatedStroke.opacity;
        ctx.beginPath();
        const len = updatedStroke.points.length;
        ctx.moveTo(updatedStroke.points[len - 2].x, updatedStroke.points[len - 2].y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDrawing && toolMode === 'eraser') {
      setIsDrawing(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      return;
    }

    if (isDrawing && currentStroke) {
      setIsDrawing(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}

      if (currentStroke.points.length > 1) {
        const newStrokes = [...pageState.strokes, currentStroke];
        onUpdatePageState(pageNumber, {
          ...pageState,
          strokes: newStrokes
        });
      }
      setCurrentStroke(null);
    } else if (dragStartPos) {
      const rect = drawCanvasRef.current?.getBoundingClientRect();
      if (rect) {
        const curX = e.clientX - rect.left;
        const curY = e.clientY - rect.top;
        const x = Math.min(dragStartPos.x, curX);
        const y = Math.min(dragStartPos.y, curY);
        const width = Math.abs(curX - dragStartPos.x);
        const height = Math.abs(curY - dragStartPos.y);

        if (width > 10 && height > 10) {
          const isWhiteout = toolMode === 'whiteout';
          const newArea: AnyAnnotation = {
            id: `${isWhiteout ? 'whiteout' : 'area'}_${Date.now()}`,
            pageNumber,
            type: isWhiteout ? 'whiteout' : 'highlight_area',
            x,
            y,
            width,
            height,
            color: isWhiteout ? '#ffffff' : 'rgba(255, 235, 59, 0.40)'
          };
          onUpdatePageState(pageNumber, {
            ...pageState,
            annotations: [...pageState.annotations, newArea]
          });
        }
      }
      setDragStartPos(null);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  // Text selection handler
  const handleMouseUp = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      setTextMenuPos(null);
      setSelectedText('');
      return;
    }

    const text = selection.toString().trim();
    if (text.length > 0) {
      setSelectedText(text);
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (containerRect) {
        setTextMenuPos({
          x: rect.left - containerRect.left + rect.width / 2,
          y: rect.top - containerRect.top - 45
        });
      }
    }
  };

  // Text Selection Actions
  const applyTextHighlight = (color: string) => {
    if (!selectedText) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();

    if (containerRect) {
      const newAnno: AnyAnnotation = {
        id: `th_${Date.now()}`,
        pageNumber,
        type: 'text_highlight',
        text: selectedText,
        x: rect.left - containerRect.left,
        y: rect.top - containerRect.top,
        width: rect.width,
        height: rect.height,
        color
      };
      onUpdatePageState(pageNumber, {
        ...pageState,
        annotations: [...pageState.annotations, newAnno]
      });
      onTextActionToast(`Highlighted text in ${color}`);
    }
    selection.removeAllRanges();
    setTextMenuPos(null);
  };

  const copyText = () => {
    if (!selectedText) return;
    navigator.clipboard.writeText(selectedText);
    onTextActionToast('Text copied to clipboard!');
    setTextMenuPos(null);
  };

  const speakText = () => {
    if (!selectedText) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(selectedText);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
      onTextActionToast('Speaking selected text...');
    } else {
      onTextActionToast('Text-to-speech not supported in browser');
    }
    setTextMenuPos(null);
  };

  const createNoteFromSelection = () => {
    if (!selectedText) return;
    const newNote: StickyNoteItem = {
      id: `note_${Date.now()}`,
      pageNumber,
      type: 'note',
      text: selectedText,
      x: 40,
      y: 80,
      width: 180,
      height: 120,
      color: '#FEF08A',
      author: 'Selection Bookmark',
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    onUpdatePageState(pageNumber, {
      ...pageState,
      annotations: [...pageState.annotations, newNote]
    });
    onTextActionToast('Created sticky note from selection!');
    setTextMenuPos(null);
  };

  // Paper filter class based on eye-care theme
  const getThemeClass = () => {
    switch (eyeCareTheme) {
      case 'warm': return 'theme-warm';
      case 'parchment': return 'theme-parchment';
      case 'sage': return 'theme-sage';
      case 'vivid': return 'theme-vivid';
      case 'oled': return 'theme-oled';
      default: return '';
    }
  };

  return (
    <div
      ref={containerRef}
      data-page-number={pageNumber}
      onMouseUp={handleMouseUp}
      className={`relative my-6 mx-auto rounded shadow-2xl ${getThemeClass()}`}
      style={{
        width: `${pageSize.width}px`,
        height: `${pageSize.height}px`,
        backgroundColor: '#ffffff',
        contain: 'layout style paint'
      }}
    >
      {/* 1. Underlying PDF Render Canvas */}
      <canvas
        ref={pdfCanvasRef}
        className="block rounded pointer-events-none"
        style={{
          filter: 'var(--paper-filter, none)',
          backgroundColor: 'var(--paper-bg, #ffffff)'
        }}
      />

      {/* 2. Freehand Drawing Canvas (Pen / Highlighter / Eraser / Area / Whiteout) */}
      <canvas
        ref={drawCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="absolute inset-0 z-10"
        style={{
          cursor:
            toolMode === 'pen' || toolMode === 'free_highlighter'
              ? 'crosshair'
              : toolMode === 'highlight_area' || toolMode === 'whiteout'
              ? 'cell'
              : toolMode === 'eraser'
              ? 'not-allowed'
              : 'default',
          pointerEvents:
            toolMode === 'pen' ||
            toolMode === 'free_highlighter' ||
            toolMode === 'highlight_area' ||
            toolMode === 'whiteout' ||
            toolMode === 'eraser'
              ? 'auto'
              : 'none'
        }}
      />

      {/* 3. Annotation Items Layer */}
      {pageState.annotations.map((anno) => (
        <AnnotationItem
          key={anno.id}
          annotation={anno}
          isSelected={selectedAnnotationId === anno.id}
          onSelect={(id) => setSelectedAnnotationId(id)}
          onUpdate={(updated) => {
            const newAnnos = pageState.annotations.map((a) => (a.id === updated.id ? updated : a));
            onUpdatePageState(pageNumber, { ...pageState, annotations: newAnnos });
          }}
          onDelete={(id) => {
            const newAnnos = pageState.annotations.filter((a) => a.id !== id);
            onUpdatePageState(pageNumber, { ...pageState, annotations: newAnnos });
          }}
          toolMode={toolMode}
        />
      ))}

      {/* 4. Floating Quick Action Text Selection Bar */}
      {textMenuPos && selectedText && (
        <div
          style={{
            position: 'absolute',
            left: `${textMenuPos.x}px`,
            top: `${textMenuPos.y}px`,
            transform: 'translateX(-50%)'
          }}
          className="z-50 bg-[#160A1A]/95 backdrop-blur-xl border border-white/20 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 animate-popover"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Quick Highlighter Buttons */}
          <button
            onClick={() => applyTextHighlight('rgba(255, 235, 59, 0.45)')}
            className="w-4 h-4 rounded-full bg-[#ffeb3b] hover:scale-125 transition"
            title="Yellow Highlight"
          />
          <button
            onClick={() => applyTextHighlight('rgba(0, 230, 118, 0.45)')}
            className="w-4 h-4 rounded-full bg-[#00e676] hover:scale-125 transition"
            title="Green Highlight"
          />
          <button
            onClick={() => applyTextHighlight('rgba(0, 176, 255, 0.45)')}
            className="w-4 h-4 rounded-full bg-[#00b0ff] hover:scale-125 transition"
            title="Blue Highlight"
          />
          <button
            onClick={() => applyTextHighlight('rgba(245, 0, 255, 0.45)')}
            className="w-4 h-4 rounded-full bg-[#f500ff] hover:scale-125 transition"
            title="Magenta Highlight"
          />

          <div className="h-3 w-px bg-white/20 mx-1"></div>

          <button
            onClick={copyText}
            className="p-1 rounded-full text-white hover:bg-white/10"
            title="Copy Text"
          >
            <span className="material-symbols-rounded text-sm">content_copy</span>
          </button>
          <button
            onClick={speakText}
            className="p-1 rounded-full text-white hover:bg-white/10"
            title="Read Aloud"
          >
            <span className="material-symbols-rounded text-sm">volume_up</span>
          </button>
          <button
            onClick={createNoteFromSelection}
            className="p-1 rounded-full text-amber-300 hover:bg-white/10"
            title="Create Sticky Note"
          >
            <span className="material-symbols-rounded text-sm">note_add</span>
          </button>
        </div>
      )}

      {/* Page Number Watermark */}
      <div className="absolute bottom-2 right-3 text-[10px] font-bold text-gray-400 select-none opacity-50">
        Page {pageNumber}
      </div>
    </div>
  );
};
