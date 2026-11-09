import React, { useRef, useState, useEffect } from 'react';

interface RoughPadProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoughPad: React.FC<RoughPadProps> = ({ isOpen, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState('#111111');
  const [isEraser, setIsEraser] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    if (isOpen && canvasRef.current) {
      const canvas = canvasRef.current;
      canvas.width = 400;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFDE7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = isEraser ? '#FFFDE7' : color;
    ctx.lineWidth = isEraser ? 16 : 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDrawing(false);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFDE7';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  };

  const downloadCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `rough-pad-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="fixed bottom-20 right-6 z-50 w-96 bg-[#1A0E20]/95 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl overflow-hidden select-none animate-popover">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#221027] border-b border-white/10 text-xs font-bold text-white">
        <div className="flex items-center gap-1.5 text-[#F500FF]">
          <span className="material-symbols-rounded text-base">gesture</span>
          <span>Rough Pad Scratchpad</span>
        </div>
        <div className="flex items-center gap-1">
          <input
            type="color"
            value={color}
            onChange={(e) => { setColor(e.target.value); setIsEraser(false); }}
            className="w-5 h-5 rounded-full border-none cursor-pointer"
            title="Pen Color"
          />
          <button
            onClick={() => setIsEraser(!isEraser)}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
              isEraser ? 'bg-[#F500FF] text-white' : 'text-gray-300 hover:bg-white/10'
            }`}
          >
            Eraser
          </button>
          <button
            onClick={clearCanvas}
            className="p-1 rounded text-rose-400 hover:bg-rose-500/20"
            title="Clear Scratchpad"
          >
            <span className="material-symbols-rounded text-sm">delete_sweep</span>
          </button>
          <button
            onClick={downloadCanvas}
            className="p-1 rounded text-emerald-400 hover:bg-emerald-500/20"
            title="Save PNG"
          >
            <span className="material-symbols-rounded text-sm">download</span>
          </button>
          <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-white">
            ✕
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="w-full h-64 block cursor-crosshair touch-none"
      />
    </div>
  );
};
