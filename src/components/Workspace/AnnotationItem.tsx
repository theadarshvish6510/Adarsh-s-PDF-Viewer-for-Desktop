import React, { useState } from 'react';
import { AnyAnnotation, ToolMode } from '../../types';

interface AnnotationItemProps {
  annotation: AnyAnnotation;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onUpdate: (updated: AnyAnnotation) => void;
  onDelete: (id: string) => void;
  toolMode: ToolMode;
}

export const AnnotationItem: React.FC<AnnotationItemProps> = ({
  annotation,
  isSelected,
  onSelect,
  onUpdate,
  onDelete,
  toolMode
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    onSelect(annotation.id);

    if (toolMode === 'eraser') {
      onDelete(annotation.id);
      return;
    }

    if (toolMode === 'select') {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - annotation.x,
        y: e.clientY - annotation.y
      });
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    e.stopPropagation();
    const newX = Math.max(0, e.clientX - dragOffset.x);
    const newY = Math.max(0, e.clientY - dragOffset.y);
    onUpdate({
      ...annotation,
      x: newX,
      y: newY
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  // Render different annotation types
  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        position: 'absolute',
        left: `${annotation.x}px`,
        top: `${annotation.y}px`,
        width: `${annotation.width}px`,
        minHeight: `${annotation.height}px`,
        cursor: toolMode === 'eraser' ? 'not-allowed' : (toolMode === 'select' ? 'move' : 'default'),
        zIndex: isSelected ? 30 : 20,
      }}
      className={`group transition-shadow select-none ${
        isSelected ? 'ring-2 ring-[#F500FF] shadow-2xl' : 'hover:ring-1 hover:ring-white/40'
      }`}
    >
      {/* Floating Toolbar for Selected Item */}
      {isSelected && (
        <div
          className="absolute -top-9 left-0 flex items-center gap-1 bg-[#1A0E20] border border-white/20 rounded-full px-2 py-1 shadow-xl z-50 text-[10px] text-white"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => onDelete(annotation.id)}
            className="p-1 rounded-full text-rose-400 hover:bg-rose-500/20"
            title="Delete Annotation"
          >
            <span className="material-symbols-rounded text-sm">delete</span>
          </button>
        </div>
      )}

      {/* 1. TEXT ANNOTATION */}
      {annotation.type === 'text' && (
        <div
          className="w-full h-full p-2 rounded-lg"
          style={{
            color: annotation.color || '#000000',
            backgroundColor: annotation.backgroundColor || 'rgba(255, 255, 255, 0.85)',
            fontSize: `${annotation.fontSize || 14}px`,
            fontFamily: annotation.fontFamily || 'sans-serif'
          }}
        >
          <textarea
            value={annotation.text}
            onChange={(e) => onUpdate({ ...annotation, text: e.target.value })}
            className="w-full bg-transparent resize-none border-none outline-none font-inherit leading-relaxed"
            rows={Math.max(1, annotation.text.split('\n').length)}
          />
        </div>
      )}

      {/* 2. STICKY NOTE */}
      {annotation.type === 'note' && (
        <div
          className="w-full h-full rounded-xl shadow-lg border border-amber-300/40 p-2.5 flex flex-col"
          style={{ backgroundColor: annotation.color || '#FEF08A' }}
        >
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-amber-400/40 text-[10px] font-bold text-amber-900">
            <div className="flex items-center gap-1">
              <span className="material-symbols-rounded text-xs">sticky_note_2</span>
              <span>{annotation.author || 'Study Note'}</span>
            </div>
            <span className="opacity-70 text-[9px]">{annotation.date}</span>
          </div>
          <textarea
            value={annotation.text}
            onChange={(e) => onUpdate({ ...annotation, text: e.target.value })}
            className="w-full flex-1 bg-transparent resize-none border-none outline-none text-xs text-amber-950 font-medium leading-normal"
            placeholder="Write note here..."
          />
        </div>
      )}

      {/* 3. CALLOUT BUBBLE */}
      {annotation.type === 'callout' && (
        <div
          className="relative w-full rounded-2xl shadow-lg border border-indigo-400/30 p-2.5 text-xs text-indigo-950 font-medium"
          style={{ backgroundColor: annotation.color || '#E0E7FF' }}
        >
          <textarea
            value={annotation.text}
            onChange={(e) => onUpdate({ ...annotation, text: e.target.value })}
            className="w-full bg-transparent resize-none border-none outline-none font-inherit"
            rows={2}
          />
          {/* Callout Tail */}
          <div
            className="absolute -bottom-2 left-6 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px]"
            style={{ borderTopColor: annotation.color || '#E0E7FF' }}
          ></div>
        </div>
      )}

      {/* 4. SHAPES (Rectangle, Circle, Line, Arrow, Star) */}
      {annotation.type === 'shape' && (
        <div className="w-full h-full pointer-events-none">
          <svg className="w-full h-full overflow-visible">
            {annotation.shape === 'rectangle' && (
              <rect
                x={annotation.strokeWidth / 2}
                y={annotation.strokeWidth / 2}
                width={annotation.width - annotation.strokeWidth}
                height={annotation.height - annotation.strokeWidth}
                fill={annotation.fillColor || 'transparent'}
                stroke={annotation.strokeColor || '#ff5252'}
                strokeWidth={annotation.strokeWidth || 2}
                rx={6}
              />
            )}
            {annotation.shape === 'circle' && (
              <ellipse
                cx={annotation.width / 2}
                cy={annotation.height / 2}
                rx={Math.max(1, (annotation.width - annotation.strokeWidth) / 2)}
                ry={Math.max(1, (annotation.height - annotation.strokeWidth) / 2)}
                fill={annotation.fillColor || 'transparent'}
                stroke={annotation.strokeColor || '#00e676'}
                strokeWidth={annotation.strokeWidth || 2}
              />
            )}
            {annotation.shape === 'line' && (
              <line
                x1={0}
                y1={0}
                x2={annotation.width}
                y2={annotation.height}
                stroke={annotation.strokeColor || '#00b0ff'}
                strokeWidth={annotation.strokeWidth || 2}
                strokeLinecap="round"
              />
            )}
            {annotation.shape === 'arrow' && (
              <>
                <defs>
                  <marker
                    id={`arrowhead-${annotation.id}`}
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="4"
                    orient="auto"
                  >
                    <polygon points="0 0, 8 4, 0 8" fill={annotation.strokeColor || '#ff9f43'} />
                  </marker>
                </defs>
                <line
                  x1={0}
                  y1={0}
                  x2={annotation.width}
                  y2={annotation.height}
                  stroke={annotation.strokeColor || '#ff9f43'}
                  strokeWidth={annotation.strokeWidth || 2}
                  strokeLinecap="round"
                  markerEnd={`url(#arrowhead-${annotation.id})`}
                />
              </>
            )}
            {annotation.shape === 'star' && (
              <polygon
                points="50,5 64,36 98,36 70,57 81,91 50,70 19,91 30,57 2,36 36,36"
                transform={`scale(${annotation.width / 100}, ${annotation.height / 100})`}
                fill={annotation.fillColor || '#FFD700'}
                stroke={annotation.strokeColor || '#B8860B'}
                strokeWidth={annotation.strokeWidth || 2}
              />
            )}
          </svg>
        </div>
      )}

      {/* 5. TABLE ANNOTATION */}
      {annotation.type === 'table' && (
        <div className="w-full bg-[#1A0E20]/95 backdrop-blur-md rounded-xl border border-white/20 p-2 shadow-2xl overflow-hidden">
          <div className="text-[11px] font-extrabold text-[#F500FF] px-2 py-1 border-b border-white/10 flex items-center justify-between">
            <span>{annotation.title}</span>
            <span className="text-[9px] text-gray-400">{annotation.rows}x{annotation.cols}</span>
          </div>
          <div className="overflow-x-auto mt-1">
            <table className="w-full text-left text-xs border-collapse">
              <tbody>
                {annotation.data.map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx === 0 ? 'bg-white/10 font-bold' : 'hover:bg-white/5'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-white/10 p-1.5 min-w-[50px]">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) => {
                            const newData = annotation.data.map((r, ri) =>
                              ri === rIdx ? r.map((c, ci) => (ci === cIdx ? e.target.value : c)) : r
                            );
                            onUpdate({ ...annotation, data: newData });
                          }}
                          className="w-full bg-transparent border-none outline-none text-white text-xs"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. IMAGE ANNOTATION */}
      {annotation.type === 'image' && (
        <div className="w-full h-full rounded-lg overflow-hidden border border-white/20 shadow-md">
          <img src={annotation.src} alt="Annotation" className="w-full h-full object-contain pointer-events-none" />
        </div>
      )}

      {/* 7. NEET QUESTION STUDY BOX */}
      {annotation.type === 'neet_box' && (
        <div
          className="w-full rounded-2xl shadow-xl overflow-hidden border-2 bg-white"
          style={{ borderColor: annotation.headerColor }}
        >
          <div
            className="px-3 py-1.5 flex items-center justify-between text-white text-xs font-bold uppercase tracking-wider"
            style={{ backgroundColor: annotation.headerColor }}
          >
            <span>{annotation.boxType}</span>
            <span className="material-symbols-rounded text-sm">quiz</span>
          </div>
          <div className="p-3">
            <input
              type="text"
              value={annotation.title}
              onChange={(e) => onUpdate({ ...annotation, title: e.target.value })}
              className="w-full font-bold text-xs text-gray-900 border-b border-gray-200 pb-1 mb-2 outline-none"
              placeholder="Question Topic / Chapter"
            />
            <textarea
              value={annotation.content}
              onChange={(e) => onUpdate({ ...annotation, content: e.target.value })}
              className="w-full text-xs text-gray-800 outline-none resize-none leading-relaxed"
              rows={3}
              placeholder="Question details or solution notes..."
            />
          </div>
        </div>
      )}

      {/* 8. HIGHLIGHT RECTANGULAR AREA & TEXT HIGHLIGHT */}
      {(annotation.type === 'highlight_area' || annotation.type === 'text_highlight') && (
        <div
          className="w-full h-full rounded pointer-events-auto"
          style={{ backgroundColor: annotation.color || 'rgba(255, 235, 59, 0.35)' }}
        />
      )}

      {/* 9. UNDERLINE & STRIKETHROUGH */}
      {annotation.type === 'underline' && (
        <div
          className="w-full h-full border-b-2"
          style={{ borderColor: annotation.color || '#00e676' }}
        />
      )}
      {annotation.type === 'strikethrough' && (
        <div className="w-full h-full flex items-center">
          <div
            className="w-full h-0.5"
            style={{ backgroundColor: annotation.color || '#ff5252' }}
          />
        </div>
      )}

      {/* 10. WHITEOUT */}
      {annotation.type === 'whiteout' && (
        <div
          className="w-full h-full rounded-sm shadow-sm"
          style={{ backgroundColor: annotation.color || '#ffffff' }}
        />
      )}
    </div>
  );
};
