import React, { useState, useEffect } from 'react';

interface BottomNavProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  scale: number;
  onScaleChange: (scale: number) => void;
  onFitWidth: () => void;
  eyeCareTheme: string;
  onCycleEyeCareTheme: () => void;
  onToggleFullscreen: () => void;
  hidden?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  scale,
  onScaleChange,
  onFitWidth,
  eyeCareTheme,
  onCycleEyeCareTheme,
  onToggleFullscreen,
  hidden = false
}) => {
  const [pageInputVal, setPageInputVal] = useState(currentPage.toString());

  useEffect(() => {
    setPageInputVal(currentPage.toString());
  }, [currentPage]);

  const handlePageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(pageInputVal, 10);
    if (!isNaN(p) && p >= 1 && p <= totalPages) {
      onPageChange(p);
    } else {
      setPageInputVal(currentPage.toString());
    }
  };

  if (hidden) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-[#160B1B]/95 backdrop-blur-xl border border-white/15 px-3 py-1.5 rounded-full shadow-2xl flex items-center gap-2 select-none max-w-[95vw] overflow-x-auto">
      {/* Page Navigation Group */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(1)}
          disabled={currentPage <= 1}
          className="p-1 rounded-full text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="First Page"
        >
          <span className="material-symbols-rounded text-lg">first_page</span>
        </button>
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="p-1 rounded-full text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="Previous Page"
        >
          <span className="material-symbols-rounded text-lg">chevron_left</span>
        </button>
      </div>

      {/* Page Jump Form */}
      <form onSubmit={handlePageSubmit} className="flex items-center gap-1 bg-[#221027] px-2.5 py-1 rounded-full border border-white/10">
        <span className="text-[11px] font-bold text-gray-400">Page</span>
        <input
          type="text"
          value={pageInputVal}
          onChange={(e) => setPageInputVal(e.target.value)}
          onBlur={handlePageSubmit}
          className="w-8 text-center bg-transparent text-white text-xs font-bold focus:outline-none"
        />
        <span className="text-[11px] font-bold text-gray-400">/ {totalPages || 1}</span>
      </form>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="p-1 rounded-full text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="Next Page"
        >
          <span className="material-symbols-rounded text-lg">chevron_right</span>
        </button>
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages}
          className="p-1 rounded-full text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition"
          title="Last Page"
        >
          <span className="material-symbols-rounded text-lg">last_page</span>
        </button>
      </div>

      <div className="h-4 w-px bg-white/10 mx-1"></div>

      {/* Zoom Controls */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onScaleChange(Math.max(0.4, Number((scale - 0.1).toFixed(2))))}
          className="p-1 rounded-full text-white hover:bg-white/10 transition"
          title="Zoom Out"
        >
          <span className="material-symbols-rounded text-lg">zoom_out</span>
        </button>

        <input
          type="range"
          min="0.4"
          max="3.0"
          step="0.05"
          value={scale}
          onChange={(e) => onScaleChange(parseFloat(e.target.value))}
          className="w-20 sm:w-28 accent-[#F500FF] cursor-pointer"
          title="Adjust Zoom"
        />

        <button
          onClick={() => onScaleChange(Math.min(3.0, Number((scale + 0.1).toFixed(2))))}
          className="p-1 rounded-full text-white hover:bg-white/10 transition"
          title="Zoom In"
        >
          <span className="material-symbols-rounded text-lg">zoom_in</span>
        </button>

        <button
          onClick={onFitWidth}
          className="px-2 py-0.5 rounded-full bg-[#221027] border border-white/10 text-[#FFA6FF] hover:bg-[#F500FF]/20 text-[11px] font-extrabold tracking-wider transition"
          title="Reset Zoom / Fit Width"
        >
          {Math.round(scale * 100)}%
        </button>
      </div>

      <div className="h-4 w-px bg-white/10 mx-1"></div>

      {/* Reading Theme & Fullscreen */}
      <div className="flex items-center gap-1">
        <button
          onClick={onCycleEyeCareTheme}
          className="p-1.5 rounded-full text-amber-300 hover:bg-white/10 transition relative group"
          title={`Eye-Care Mode (${eyeCareTheme.toUpperCase()})`}
        >
          <span className="material-symbols-rounded text-lg">palette</span>
        </button>

        <button
          onClick={onToggleFullscreen}
          className="p-1.5 rounded-full text-white hover:bg-white/10 transition"
          title="Toggle Fullscreen"
        >
          <span className="material-symbols-rounded text-lg">fullscreen</span>
        </button>
      </div>
    </div>
  );
};
