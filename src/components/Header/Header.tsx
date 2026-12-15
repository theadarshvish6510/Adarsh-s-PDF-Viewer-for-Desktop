import React, { useState, useRef } from 'react';
import { ToolMode, ShapeType, NeetBoxType } from '../../types';

interface HeaderProps {
  activeTab: 'home' | 'comment' | 'tools';
  setActiveTab: (tab: 'home' | 'comment' | 'tools') => void;
  toolMode: ToolMode;
  setToolMode: (mode: ToolMode) => void;
  docCount: number;
  currentDocName: string;
  onImportClick: () => void;
  onImageImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onFitWidth: () => void;
  onFitHeight: () => void;
  onRotate: () => void;
  onSavePdf: () => void;
  onOpenSettings: () => void;
  onOpenMultiDoc: () => void;
  // Tools and options
  penColor: string;
  setPenColor: (c: string) => void;
  penWidth: number;
  setPenWidth: (w: number) => void;
  hlColor: string;
  setHlColor: (c: string) => void;
  hlWidth: number;
  setHlWidth: (w: number) => void;
  onAddText: () => void;
  onAddShape: (shape: ShapeType) => void;
  onAddTable: (rows: number, cols: number, title: string) => void;
  onAddCallout: () => void;
  onAddStickyNote: () => void;
  onAddNeetBox: (type: NeetBoxType) => void;
  onToggleRoughPad: () => void;
  onToggleTimer: () => void;
  onToggleCalculator: () => void;
  onToggleMiniPreview: () => void;
  onPageDown: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  toolMode,
  setToolMode,
  docCount,
  currentDocName,
  onImportClick,
  onImageImport,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onFitWidth,
  onFitHeight,
  onRotate,
  onSavePdf,
  onOpenSettings,
  onOpenMultiDoc,
  penColor,
  setPenColor,
  penWidth,
  setPenWidth,
  hlColor,
  setHlColor,
  hlWidth,
  setHlWidth,
  onAddText,
  onAddShape,
  onAddTable,
  onAddCallout,
  onAddStickyNote,
  onAddNeetBox,
  onToggleRoughPad,
  onToggleTimer,
  onToggleCalculator,
  onToggleMiniPreview,
  onPageDown
}) => {
  const [showPenMenu, setShowPenMenu] = useState(false);
  const [showHlMenu, setShowHlMenu] = useState(false);
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showNeetMenu, setShowNeetMenu] = useState(false);

  // Table form state
  const [tableRows, setTableRows] = useState(4);
  const [tableCols, setTableCols] = useState(3);
  const [tableTitle, setTableTitle] = useState('Study Summary');

  const imageInputRef = useRef<HTMLInputElement>(null);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#120A16]/95 backdrop-blur-xl border-b border-white/10 shadow-lg select-none">
      {/* Top Nav Row */}
      <div className="flex items-center justify-between px-4 h-14">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3">
          <img
            src="./icon-512.png"
            onError={(e) => {
              (e.target as HTMLImageElement).src = './pdf-file-icon-256.png';
            }}
            alt="AM PDF Studio Logo"
            className="w-8 h-8 rounded-lg object-contain border border-white/20 shadow-md bg-[#09030B]"
          />
          <div className="flex flex-col text-left">
            <span className="font-extrabold text-sm tracking-tight text-white flex items-center gap-1.5">
              Adarsh's PDF Viewer
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#F500FF]/20 text-[#FFA6FF] border border-[#F500FF]/30">
                PRO
              </span>
            </span>
            <span className="text-[11px] text-gray-400 font-medium truncate max-w-[200px]" title={currentDocName}>
              {currentDocName || 'Untitled Document.pdf'}
            </span>
          </div>
        </div>

        {/* Center Tabs: Home, Comment, Tools */}
        <div className="flex items-center bg-[#1A0E20] p-1 rounded-full border border-white/10">
          <button
            onClick={() => setActiveTab('home')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              activeTab === 'home'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-rounded text-base">home</span>
            <span>Home</span>
          </button>

          <button
            onClick={() => setActiveTab('comment')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              activeTab === 'comment'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-rounded text-base">edit_note</span>
            <span>Comment</span>
          </button>

          <button
            onClick={() => setActiveTab('tools')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              activeTab === 'tools'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'text-gray-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="material-symbols-rounded text-base">widgets</span>
            <span>Tools</span>
          </button>
        </div>

        {/* Right Action Icons: PDFs, Settings, Save */}
        <div className="flex items-center gap-2">
          {/* Multi-PDF Manager Button */}
          <button
            onClick={onOpenMultiDoc}
            className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1A0E20] border border-white/10 hover:border-[#F500FF]/50 text-white text-xs font-semibold hover:bg-white/5 transition"
            title="Manage Open Documents"
          >
            <span className="material-symbols-rounded text-[#F500FF] text-lg">description</span>
            <span>PDFs</span>
            <span className="ml-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F500FF] text-white text-[10px] font-extrabold flex items-center justify-center">
              {docCount}
            </span>
          </button>

          {/* Settings Button */}
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1A0E20] border border-white/10 hover:border-white/20 text-white text-xs font-semibold hover:bg-white/5 transition"
            title="Studio Settings & Customization"
          >
            <span className="material-symbols-rounded text-lg">settings</span>
            <span className="hidden sm:inline">Settings</span>
          </button>

          {/* Save / Export Button */}
          <button
            onClick={onSavePdf}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold shadow-md shadow-emerald-500/20 transition active:scale-95"
            title="Direct Save & Export PDF"
          >
            <span className="material-symbols-rounded text-lg">save</span>
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Toolbar Sub-Bar */}
      <div className="flex items-center justify-center px-4 py-1.5 bg-[#170C1B] border-t border-white/5 overflow-x-auto">
        {/* Hidden image uploader */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onImageImport}
        />

        {/* 1. HOME TAB TOOLBAR */}
        {activeTab === 'home' && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Import & Select */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={onImportClick}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Import PDF File"
              >
                <span className="material-symbols-rounded text-[#F500FF]">upload_file</span>
                <span>Import</span>
              </button>

              <button
                onClick={() => setToolMode('select')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'select'
                    ? 'bg-[#00cec9] text-black shadow'
                    : 'text-white hover:bg-white/10'
                }`}
                title="Select Mode"
              >
                <span className="material-symbols-rounded">arrow_selector_tool</span>
                <span>Select</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Undo / Redo */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={onUndo}
                disabled={!canUndo}
                className={`p-1.5 rounded-full ${canUndo ? 'text-white hover:bg-white/10' : 'text-gray-500 opacity-40 cursor-not-allowed'}`}
                title="Undo (Ctrl+Z)"
              >
                <span className="material-symbols-rounded">undo</span>
              </button>
              <button
                onClick={onRedo}
                disabled={!canRedo}
                className={`p-1.5 rounded-full ${canRedo ? 'text-white hover:bg-white/10' : 'text-gray-500 opacity-40 cursor-not-allowed'}`}
                title="Redo (Ctrl+Y)"
              >
                <span className="material-symbols-rounded">redo</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Fit Width, Fit Height, Rotate */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={onFitWidth}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Fit to Screen Width"
              >
                <span className="material-symbols-rounded text-emerald-400">fit_screen</span>
                <span>Fit Width</span>
              </button>
              <button
                onClick={onFitHeight}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Fit to Screen Height"
              >
                <span className="material-symbols-rounded text-blue-300">height</span>
                <span>Fit Height</span>
              </button>
              <button
                onClick={onRotate}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Rotate 90° Clockwise"
              >
                <span className="material-symbols-rounded text-amber-400">rotate_right</span>
                <span>Rotate</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Image & Text */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={() => imageInputRef.current?.click()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert Image"
              >
                <span className="material-symbols-rounded text-rose-400">add_photo_alternate</span>
                <span>Image</span>
              </button>
              <button
                onClick={onAddText}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'text' ? 'bg-[#00e676] text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Add Text Box"
              >
                <span className="material-symbols-rounded text-[#00e676]">text_fields</span>
                <span>Text</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Table & Shape */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10 relative">
              <button
                onClick={() => setShowTableMenu(!showTableMenu)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert Table Grid"
              >
                <span className="material-symbols-rounded text-cyan-400">table_chart</span>
                <span>Table</span>
                <span className="material-symbols-rounded text-sm">expand_more</span>
              </button>

              {/* Table Popover */}
              {showTableMenu && (
                <div className="absolute top-10 left-0 w-64 bg-[#1E0F25] border border-white/20 rounded-2xl shadow-2xl p-4 z-50 animate-popover">
                  <div className="text-xs font-bold text-white mb-2 flex items-center justify-between">
                    <span>Insert Table Grid</span>
                    <button onClick={() => setShowTableMenu(false)} className="text-gray-400 hover:text-white">✕</button>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <div>
                      <label className="text-[10px] text-gray-400 block mb-1">Title</label>
                      <input
                        type="text"
                        value={tableTitle}
                        onChange={(e) => setTableTitle(e.target.value)}
                        className="w-full bg-[#120817] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-gray-400 block mb-1">Rows (1-20)</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={tableRows}
                          onChange={(e) => setTableRows(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full bg-[#120817] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-400 block mb-1">Cols (1-10)</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={tableCols}
                          onChange={(e) => setTableCols(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full bg-[#120817] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                        />
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onAddTable(tableRows, tableCols, tableTitle);
                        setShowTableMenu(false);
                      }}
                      className="w-full mt-1 py-1.5 bg-[#00cec9] hover:bg-[#00cec9]/90 text-black text-xs font-bold rounded-lg transition"
                    >
                      Insert Table
                    </button>
                  </div>
                </div>
              )}

              {/* Shape Menu Button */}
              <button
                onClick={() => setShowShapeMenu(!showShapeMenu)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert Shape"
              >
                <span className="material-symbols-rounded text-amber-400">shapes</span>
                <span>Shape</span>
                <span className="material-symbols-rounded text-sm">expand_more</span>
              </button>

              {/* Shape Popover */}
              {showShapeMenu && (
                <div className="absolute top-10 right-0 w-44 bg-[#1E0F25] border border-white/20 rounded-2xl shadow-2xl p-2 z-50 animate-popover">
                  <div className="flex flex-col gap-1 text-xs font-medium text-white">
                    <button
                      onClick={() => { onAddShape('rectangle'); setShowShapeMenu(false); }}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-white/10 transition text-left"
                    >
                      <span className="material-symbols-rounded text-rose-400">crop_square</span>
                      <span>Rectangle</span>
                    </button>
                    <button
                      onClick={() => { onAddShape('circle'); setShowShapeMenu(false); }}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-white/10 transition text-left"
                    >
                      <span className="material-symbols-rounded text-emerald-400">radio_button_unchecked</span>
                      <span>Circle / Oval</span>
                    </button>
                    <button
                      onClick={() => { onAddShape('line'); setShowShapeMenu(false); }}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-white/10 transition text-left"
                    >
                      <span className="material-symbols-rounded text-cyan-400">horizontal_rule</span>
                      <span>Straight Line</span>
                    </button>
                    <button
                      onClick={() => { onAddShape('arrow'); setShowShapeMenu(false); }}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-white/10 transition text-left"
                    >
                      <span className="material-symbols-rounded text-amber-400">arrow_right_alt</span>
                      <span>Vector Arrow</span>
                    </button>
                    <button
                      onClick={() => { onAddShape('star'); setShowShapeMenu(false); }}
                      className="flex items-center gap-2 p-2 rounded-xl hover:bg-white/10 transition text-left"
                    >
                      <span className="material-symbols-rounded text-purple-400">star</span>
                      <span>Star Badge</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. COMMENT TAB TOOLBAR */}
        {activeTab === 'comment' && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Draw Pen with split chevron */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10 relative">
              <button
                onClick={() => setToolMode('pen')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-l-full text-xs font-semibold transition ${
                  toolMode === 'pen'
                    ? 'bg-[#e056fd] text-white shadow'
                    : 'text-white hover:bg-white/10'
                }`}
                title="Freehand Pen (Draw on PDF)"
              >
                <span className="material-symbols-rounded text-[#e056fd]" style={{ color: toolMode === 'pen' ? '#fff' : penColor }}>
                  draw
                </span>
                <span>Draw</span>
              </button>
              <button
                onClick={() => setShowPenMenu(!showPenMenu)}
                className="px-1.5 py-1.5 rounded-r-full text-gray-400 hover:text-white hover:bg-white/10"
                title="Pen Settings"
              >
                <span className="material-symbols-rounded text-sm">expand_more</span>
              </button>

              {/* Pen Settings Dropdown */}
              {showPenMenu && (
                <div className="absolute top-10 left-0 w-52 bg-[#1E0F25] border border-white/20 rounded-2xl shadow-2xl p-3 z-50 animate-popover">
                  <div className="text-[11px] font-bold text-gray-300 mb-1.5">Pen Color</div>
                  <div className="flex items-center gap-2 mb-3">
                    {['#e056fd', '#ff5252', '#00e676', '#00b0ff', '#ffeb3b', '#ffffff'].map((c) => (
                      <button
                        key={c}
                        onClick={() => { setPenColor(c); setToolMode('pen'); }}
                        className={`w-6 h-6 rounded-full border-2 transition ${penColor === c ? 'border-white scale-110 shadow-lg' : 'border-transparent'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <input
                      type="color"
                      value={penColor}
                      onChange={(e) => { setPenColor(e.target.value); setToolMode('pen'); }}
                      className="w-6 h-6 rounded-full border-none cursor-pointer"
                      title="Custom Color"
                    />
                  </div>
                  <div className="text-[11px] font-bold text-gray-300 mb-1.5">Thickness: {penWidth}px</div>
                  <input
                    type="range"
                    min={1}
                    max={16}
                    value={penWidth}
                    onChange={(e) => setPenWidth(parseInt(e.target.value))}
                    className="w-full accent-[#F500FF]"
                  />
                </div>
              )}
            </div>

            {/* Highlighter Pen with split chevron */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10 relative">
              <button
                onClick={() => setToolMode('free_highlighter')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-l-full text-xs font-semibold transition ${
                  toolMode === 'free_highlighter'
                    ? 'bg-amber-400 text-black shadow'
                    : 'text-white hover:bg-white/10'
                }`}
                title="Freehand Highlighter"
              >
                <span className="material-symbols-rounded text-amber-400" style={{ color: toolMode === 'free_highlighter' ? '#000' : hlColor }}>
                  ink_highlighter
                </span>
                <span>Highlighter</span>
              </button>
              <button
                onClick={() => setShowHlMenu(!showHlMenu)}
                className="px-1.5 py-1.5 rounded-r-full text-gray-400 hover:text-white hover:bg-white/10"
                title="Highlighter Settings"
              >
                <span className="material-symbols-rounded text-sm">expand_more</span>
              </button>

              {/* Highlighter Settings Dropdown */}
              {showHlMenu && (
                <div className="absolute top-10 left-0 w-52 bg-[#1E0F25] border border-white/20 rounded-2xl shadow-2xl p-3 z-50 animate-popover">
                  <div className="text-[11px] font-bold text-gray-300 mb-1.5">Highlighter Color</div>
                  <div className="flex items-center gap-2 mb-3">
                    {['#ffeb3b', '#00e676', '#00b0ff', '#ff4081', '#f500ff', '#ff9f43'].map((c) => (
                      <button
                        key={c}
                        onClick={() => { setHlColor(c); setToolMode('free_highlighter'); }}
                        className={`w-6 h-6 rounded-full border-2 transition ${hlColor === c ? 'border-white scale-110 shadow-lg' : 'border-transparent'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                    <input
                      type="color"
                      value={hlColor}
                      onChange={(e) => { setHlColor(e.target.value); setToolMode('free_highlighter'); }}
                      className="w-6 h-6 rounded-full border-none cursor-pointer"
                    />
                  </div>
                  <div className="text-[11px] font-bold text-gray-300 mb-1.5">Width: {hlWidth}px</div>
                  <input
                    type="range"
                    min={8}
                    max={48}
                    step={4}
                    value={hlWidth}
                    onChange={(e) => setHlWidth(parseInt(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              )}
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Hl-Area & Hl-Text */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={() => setToolMode('highlight_area')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'highlight_area' ? 'bg-amber-400 text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Highlight Rectangular Area"
              >
                <span className="material-symbols-rounded text-amber-400">highlight</span>
                <span>Hl-Area</span>
              </button>
              <button
                onClick={() => setToolMode('highlight_text')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'highlight_text' ? 'bg-amber-300 text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Highlight Text Spans"
              >
                <span className="material-symbols-rounded text-amber-300">format_ink_highlighter</span>
                <span>Hl-Text</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Underline & Strike */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={() => setToolMode('underline')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'underline' ? 'bg-[#00cec9] text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Underline Text"
              >
                <span className="material-symbols-rounded text-[#00cec9]">format_underlined</span>
                <span>Underline</span>
              </button>
              <button
                onClick={() => setToolMode('strikethrough')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'strikethrough' ? 'bg-red-400 text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Strikethrough Text"
              >
                <span className="material-symbols-rounded text-red-400">format_strikethrough</span>
                <span>Strike</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Call Out & Notes */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={onAddCallout}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Add Callout Bubble"
              >
                <span className="material-symbols-rounded text-indigo-400">chat_bubble</span>
                <span>Call Out</span>
              </button>
              <button
                onClick={onAddStickyNote}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Add Sticky Note"
              >
                <span className="material-symbols-rounded text-amber-300">sticky_note_2</span>
                <span>Notes</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Eraser & Rough Pad */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={() => setToolMode('eraser')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'eraser' ? 'bg-rose-500 text-white shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Erase / Remove Elements"
              >
                <span className="material-symbols-rounded text-rose-400">ink_eraser</span>
                <span>Eraser</span>
              </button>
              <button
                onClick={onToggleRoughPad}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Toggle Rough Pad Scratchpad"
              >
                <span className="material-symbols-rounded text-slate-400">gesture</span>
                <span>Rough Pad</span>
              </button>
            </div>
          </div>
        )}

        {/* 3. TOOLS TAB TOOLBAR */}
        {activeTab === 'tools' && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Pixel Timer, Mini Preview, Calculator */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={onToggleTimer}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Pomodoro / NTA Exam Focus Timer"
              >
                <span className="material-symbols-rounded text-rose-500">timer</span>
                <span>Pixel Timer</span>
              </button>
              <button
                onClick={onToggleMiniPreview}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Mini Page Overview"
              >
                <span className="material-symbols-rounded text-teal-400">preview</span>
                <span>Mini Preview</span>
              </button>
              <button
                onClick={onToggleCalculator}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Scientific Calculator"
              >
                <span className="material-symbols-rounded text-purple-400">calculate</span>
                <span>Calculator</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* Cropper / Snip & Page Down (Current Page Silent Download) */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10">
              <button
                onClick={() => setToolMode('snip')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  toolMode === 'snip' ? 'bg-emerald-500 text-black shadow' : 'text-white hover:bg-white/10'
                }`}
                title="Cropper — auto-saves cropped area directly to PDF folder"
              >
                <span className="material-symbols-rounded text-emerald-400">crop</span>
                <span>Cropper</span>
              </button>
              <button
                onClick={onPageDown}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-white hover:bg-white/10 transition"
                title="Page Down — silently save currently visible full page to PDF folder"
              >
                <span className="material-symbols-rounded text-[var(--md-sys-color-tertiary)]">download_for_offline</span>
                <span>Page Down</span>
              </button>
            </div>

            <div className="h-5 w-px bg-white/10 mx-1"></div>

            {/* NEET Question Study Boxes */}
            <div className="flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10 relative">
              <button
                onClick={() => onAddNeetBox('DPP Question')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert DPP Question Box"
              >
                <span className="material-symbols-rounded text-red-500">quiz</span>
                <span>DPP Box</span>
              </button>
              <button
                onClick={() => onAddNeetBox('Revision Question')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert Revision Box"
              >
                <span className="material-symbols-rounded text-emerald-400">auto_stories</span>
                <span>Revision Box</span>
              </button>
              <button
                onClick={() => onAddNeetBox('Conceptual Question')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-white hover:bg-white/10 transition"
                title="Insert Concept Box"
              >
                <span className="material-symbols-rounded text-blue-400">lightbulb</span>
                <span>Concept Box</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
