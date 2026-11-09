import React, { useState } from 'react';
import { AppSettings } from '../../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onResetSettings: () => void;
}

const THEME_PALETTES: Record<string, { name: string; primary: string; secondary: string; tertiary: string }> = {
  magenta: { name: 'Dynamic Lavender', primary: '#F500FF', secondary: '#FF66FF', tertiary: '#FFB0C9' },
  emerald: { name: 'Emerald Forest', primary: '#00E676', secondary: '#69F0AE', tertiary: '#A7F3D0' },
  ocean: { name: 'Ocean Cyan', primary: '#00B0FF', secondary: '#40C4FF', tertiary: '#BAE6FD' },
  amber: { name: 'Sunset Amber', primary: '#FF9F43', secondary: '#FFB870', tertiary: '#FED7AA' },
  rose: { name: 'Rose Gold', primary: '#FF4081', secondary: '#FF80AB', tertiary: '#FBCFE8' }
};

const FONTS = [
  'Google Sans Flex',
  'Inter',
  'Roboto Flex',
  'Outfit',
  'Plus Jakarta Sans',
  'Poppins',
  'Fira Code',
  'Caveat'
];

interface ShortcutItem {
  id: string;
  name: string;
  desc: string;
  category: 'file' | 'tools' | 'comment' | 'nav';
  defaultKey: string;
  icon: string;
}

const ALL_SHORTCUTS: ShortcutItem[] = [
  { id: 'save_pdf', name: 'Save & Overwrite PDF', desc: 'Direct in-place overwrite to file on disk', category: 'file', defaultKey: 'Ctrl+S', icon: 'save' },
  { id: 'import_pdf', name: 'Import PDF Document', desc: 'Open and attach local PDF file', category: 'file', defaultKey: 'Ctrl+O', icon: 'upload_file' },
  { id: 'undo', name: 'Undo Action', desc: 'Revert last drawing or annotation', category: 'file', defaultKey: 'Ctrl+Z', icon: 'undo' },
  { id: 'redo', name: 'Redo Action', desc: 'Restore reverted action', category: 'file', defaultKey: 'Ctrl+Y', icon: 'redo' },
  { id: 'select_tool', name: 'Select / Pointer Tool', desc: 'Cursor to select, move, resize items', category: 'tools', defaultKey: 'V', icon: 'arrow_selector_tool' },
  { id: 'pen_tool', name: 'Freehand Draw Pen', desc: 'Smooth drawing on PDF page', category: 'tools', defaultKey: 'P', icon: 'draw' },
  { id: 'hl_tool', name: 'Highlighter Pen (Auto-Shift)', desc: 'Draw straight clean horizontal highlights', category: 'tools', defaultKey: 'Shift+H', icon: 'ink_highlighter' },
  { id: 'hl_area', name: 'Highlight Area (Hl-Area)', desc: 'Persistent rectangle area highlighter', category: 'tools', defaultKey: 'A', icon: 'highlight' },
  { id: 'hl_text', name: 'Text Highlight (Hl-Text)', desc: 'Persistent text word highlighter', category: 'tools', defaultKey: 'H', icon: 'format_ink_highlighter' },
  { id: 'eraser', name: 'Eraser Tool', desc: 'Click annotations or strokes to erase', category: 'tools', defaultKey: 'E', icon: 'ink_eraser' },
  { id: 'snip', name: 'Snip Tool (Screenshot)', desc: 'Capture area of PDF to clipboard/image', category: 'tools', defaultKey: 'S', icon: 'crop' },
  { id: 'sticky_note', name: 'Post-it Sticky Note', desc: 'Add note with LaTeX/KaTeX support', category: 'comment', defaultKey: 'N', icon: 'sticky_note_2' },
  { id: 'callout', name: 'Callout Bubble', desc: 'Speech bubble annotation with pointer', category: 'comment', defaultKey: 'C', icon: 'chat_bubble' },
  { id: 'text_box', name: 'Text Box Annotation', desc: 'Insert formatted text on page', category: 'comment', defaultKey: 'X', icon: 'text_fields' },
  { id: 'roughpad', name: 'Rough Pad Scratchpad', desc: 'Handy floating calculation canvas', category: 'comment', defaultKey: 'R', icon: 'gesture' },
  { id: 'calculator', name: 'Scientific Calculator', desc: 'Floating calculator for physics & math', category: 'comment', defaultKey: 'K', icon: 'calculate' },
  { id: 'timer', name: 'Focus Study Timer', desc: 'Pomodoro timer widget', category: 'comment', defaultKey: 'M', icon: 'timer' },
  { id: 'mini_preview', name: 'Mini Preview Window', desc: 'Independent page inspection window', category: 'nav', defaultKey: 'Q', icon: 'preview' },
  { id: 'fit_width', name: 'Fit Page Width', desc: 'Match PDF width to laptop screen', category: 'nav', defaultKey: 'W', icon: 'fit_screen' },
  { id: 'fit_height', name: 'Fit Page Height', desc: 'Match PDF height to laptop screen', category: 'nav', defaultKey: 'F', icon: 'height' },
  { id: 'rotate', name: 'Rotate Page 90°', desc: 'Rotate page clockwise', category: 'nav', defaultKey: 'Ctrl+R', icon: 'rotate_right' },
  { id: 'next_page', name: 'Next Page', desc: 'Navigate to following page', category: 'nav', defaultKey: 'PageDown', icon: 'navigate_next' },
  { id: 'prev_page', name: 'Previous Page', desc: 'Navigate to previous page', category: 'nav', defaultKey: 'PageUp', icon: 'navigate_before' }
];

type SettingsTab = 'appearance' | 'typography' | 'workspace' | 'shortcuts' | 'github' | 'reset';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetSettings
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [shortcutFilter, setShortcutFilter] = useState<string>('all');
  const [shortcutSearch, setShortcutSearch] = useState<string>('');
  const [editingShortcutId, setEditingShortcutId] = useState<string | null>(null);

  if (!isOpen) return null;

  const customShortcuts = settings.customShortcuts || {};

  const getEffectiveShortcut = (sc: ShortcutItem) => {
    return customShortcuts[sc.id] || sc.defaultKey;
  };

  const handleStartKeyRecord = (id: string) => {
    setEditingShortcutId(id);
  };

  const handleKeyDownRecording = (e: React.KeyboardEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();

    // Ignore solitary modifier presses
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;

    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');

    let keyName = e.key;
    if (keyName === ' ') keyName = 'Space';
    else if (keyName.length === 1) keyName = keyName.toUpperCase();

    parts.push(keyName);
    const combination = parts.join('+');

    const updated = {
      ...customShortcuts,
      [id]: combination
    };
    onUpdateSettings({ customShortcuts: updated });
    setEditingShortcutId(null);
  };

  const handleResetSingleShortcut = (id: string) => {
    const updated = { ...customShortcuts };
    delete updated[id];
    onUpdateSettings({ customShortcuts: updated });
  };

  const handleResetAllShortcuts = () => {
    onUpdateSettings({ customShortcuts: {} });
  };

  const filteredShortcuts = ALL_SHORTCUTS.filter((sc) => {
    if (shortcutFilter !== 'all' && sc.category !== shortcutFilter) return false;
    if (shortcutSearch.trim()) {
      const q = shortcutSearch.toLowerCase();
      return (
        sc.name.toLowerCase().includes(q) ||
        sc.desc.toLowerCase().includes(q) ||
        getEffectiveShortcut(sc).toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-[15000] bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-popover"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl bg-[#140A18] border border-white/20 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 select-none flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F500FF]/20 border border-[#F500FF]/40 flex items-center justify-center text-[#F500FF]">
              <span className="material-symbols-rounded text-2xl">tune</span>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                Studio Settings & Customization
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F500FF]/20 text-[#FFA6FF] font-bold border border-[#F500FF]/30">
                  M3 PRO
                </span>
              </h2>
              <p className="text-xs text-gray-400">Material Design 3 Tokens • Appearance • Shortcuts • Workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition"
          >
            ✕
          </button>
        </div>

        {/* Category Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto py-2 border-b border-white/10 flex-shrink-0 min-h-[50px] scrollbar-none">
          <button
            onClick={() => setActiveTab('appearance')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'appearance'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="material-symbols-rounded text-sm">palette</span>
            <span>Appearance</span>
          </button>

          <button
            onClick={() => setActiveTab('typography')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'typography'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="material-symbols-rounded text-sm">text_fields</span>
            <span>Canvas & Font</span>
          </button>

          <button
            onClick={() => setActiveTab('workspace')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'workspace'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="material-symbols-rounded text-sm">view_stream</span>
            <span>Workspace</span>
          </button>

          <button
            onClick={() => setActiveTab('shortcuts')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'shortcuts'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'bg-[#F500FF]/15 text-[#FFA6FF] border border-[#F500FF]/30 hover:bg-[#F500FF]/25'
            }`}
          >
            <span className="material-symbols-rounded text-sm">keyboard</span>
            <span>Shortcuts (शॉर्टकट्स)</span>
          </button>

          <button
            onClick={() => setActiveTab('github')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'github'
                ? 'bg-[#F500FF] text-white shadow-md shadow-[#F500FF]/30'
                : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="material-symbols-rounded text-sm">person</span>
            <span>GitHub Profile</span>
          </button>

          <button
            onClick={() => setActiveTab('reset')}
            className={`flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0 ${
              activeTab === 'reset'
                ? 'bg-red-500/80 text-white'
                : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="material-symbols-rounded text-sm">restart_alt</span>
            <span>Reset</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {/* TAB 1: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">brightness_medium</span>
                  <span>Display & Theme Modes</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Theme Mode</span>
                      <span className="text-[11px] text-gray-400">Light / Dark UI theme</span>
                    </div>
                    <div className="flex bg-[#120716] p-0.5 rounded-full border border-white/10">
                      <button
                        onClick={() => onUpdateSettings({ mode: 'light' })}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                          settings.mode === 'light' ? 'bg-[#F500FF] text-white shadow' : 'text-gray-400'
                        }`}
                      >
                        ☀️ Light
                      </button>
                      <button
                        onClick={() => onUpdateSettings({ mode: 'dark' })}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                          settings.mode === 'dark' ? 'bg-[#F500FF] text-white shadow' : 'text-gray-400'
                        }`}
                      >
                        🌙 Dark
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Pure Dark Mode (OLED)</span>
                      <span className="text-[11px] text-gray-400">Pitch black (#000000) for OLED screens</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.pureDark}
                      onChange={(e) => onUpdateSettings({ pureDark: e.target.checked })}
                      className="w-5 h-5 accent-[#F500FF] rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Contrast Tier</span>
                      <span className="text-[11px] text-gray-400">WCAG accessibility contrast</span>
                    </div>
                    <div className="flex bg-[#120716] p-0.5 rounded-full border border-white/10">
                      {(['normal', 'medium', 'high'] as const).map((c) => (
                        <button
                          key={c}
                          onClick={() => onUpdateSettings({ contrast: c })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize transition ${
                            settings.contrast === c ? 'bg-[#F500FF] text-white shadow' : 'text-gray-400'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Backdrop Blur Glass</span>
                      <span className="text-[11px] text-gray-400">Frosted glass backdrop on bars</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.blurMode}
                      onChange={(e) => onUpdateSettings({ blurMode: e.target.checked })}
                      className="w-5 h-5 accent-[#F500FF] rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Theme Presets */}
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">format_paint</span>
                  <span>Material 3 Color Roles & Presets</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {Object.entries(THEME_PALETTES).map(([key, pal]) => {
                    const isSelected = settings.primaryColor.toUpperCase() === pal.primary.toUpperCase();
                    return (
                      <button
                        key={key}
                        onClick={() => {
                          onUpdateSettings({
                            themePreset: key,
                            primaryColor: pal.primary,
                            secondaryColor: pal.secondary,
                            tertiaryColor: pal.tertiary
                          });
                        }}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition ${
                          isSelected ? 'border-[#F500FF] bg-[#F500FF]/20 shadow-md' : 'border-white/10 bg-[#221027] hover:border-white/20'
                        }`}
                      >
                        <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: pal.primary }} />
                        <span className="text-[11px] font-bold text-white truncate">{pal.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="flex items-center justify-between bg-[#221027] p-2.5 rounded-xl border border-white/5">
                    <span className="text-xs text-gray-300 font-semibold">Primary</span>
                    <input
                      type="color"
                      value={settings.primaryColor}
                      onChange={(e) => onUpdateSettings({ primaryColor: e.target.value })}
                      className="w-7 h-7 rounded-full border-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#221027] p-2.5 rounded-xl border border-white/5">
                    <span className="text-xs text-gray-300 font-semibold">Secondary</span>
                    <input
                      type="color"
                      value={settings.secondaryColor}
                      onChange={(e) => onUpdateSettings({ secondaryColor: e.target.value })}
                      className="w-7 h-7 rounded-full border-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#221027] p-2.5 rounded-xl border border-white/5">
                    <span className="text-xs text-gray-300 font-semibold">Tertiary</span>
                    <input
                      type="color"
                      value={settings.tertiaryColor}
                      onChange={(e) => onUpdateSettings({ tertiaryColor: e.target.value })}
                      className="w-7 h-7 rounded-full border-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TYPOGRAPHY & DENSITY */}
          {activeTab === 'typography' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">text_fields</span>
                  <span>Typography & Font Family</span>
                </h3>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                  <div>
                    <span className="text-xs font-bold text-white block">Studio Interface & Study Card Font</span>
                    <span className="text-[11px] text-gray-400">Used for labels, notes, tables and UI controls</span>
                  </div>
                  <select
                    value={settings.font}
                    onChange={(e) => onUpdateSettings({ font: e.target.value })}
                    className="bg-[#120716] text-white text-xs font-semibold border border-white/15 rounded-xl px-3 py-1.5 outline-none min-w-[180px]"
                  >
                    {FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">rounded_corner</span>
                  <span>Shape Density & Border Radius</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'full', label: 'Full Pill (9999px)' },
                    { key: 'large', label: 'Large (16px)' },
                    { key: 'medium', label: 'Medium (12px)' },
                    { key: 'small', label: 'Compact (8px)' }
                  ].map((s) => (
                    <button
                      key={s.key}
                      onClick={() => onUpdateSettings({ shapeDensity: s.key as any })}
                      className={`p-3 rounded-xl text-center border transition ${
                        settings.shapeDensity === s.key
                          ? 'border-[#F500FF] bg-[#F500FF]/20 text-white font-bold'
                          : 'border-white/10 bg-[#221027] text-gray-300 hover:border-white/20'
                      }`}
                    >
                      <span className="text-xs block">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WORKSPACE & EYE CARE */}
          {activeTab === 'workspace' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">visibility</span>
                  <span>Eye Care Reading Themes</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'none', label: 'None (Default)', color: '#ffffff' },
                    { key: 'warm', label: 'Warm Night Amber', color: '#ffb74d' },
                    { key: 'parchment', label: 'Soft Parchment', color: '#fff9c4' },
                    { key: 'sage', label: 'Gentle Sage', color: '#c8e6c9' },
                    { key: 'vivid', label: 'Vivid High Contrast', color: '#81d4fa' },
                    { key: 'oled', label: 'OLED Inverted', color: '#000000' }
                  ].map((item) => (
                    <button
                      key={item.key}
                      onClick={() => onUpdateSettings({ eyeCareTheme: item.key as any })}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition ${
                        settings.eyeCareTheme === item.key
                          ? 'border-[#F500FF] bg-[#F500FF]/20 text-white font-bold'
                          : 'border-white/10 bg-[#221027] text-gray-300 hover:border-white/20'
                      }`}
                    >
                      <div className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: item.color }} />
                      <span className="text-xs truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[#F500FF] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">view_stream</span>
                  <span>Workspace Layout Controls</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Hide Bottom Navigation Bar</span>
                      <span className="text-[11px] text-gray-400">Maximize canvas workspace reading area</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.hideBottomNav}
                      onChange={(e) => onUpdateSettings({ hideBottomNav: e.target.checked })}
                      className="w-5 h-5 accent-[#F500FF] rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Show PDF Scrollbars</span>
                      <span className="text-[11px] text-gray-400">Display scrollbars during zoom</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showPdfScrollbars}
                      onChange={(e) => onUpdateSettings({ showPdfScrollbars: e.target.checked })}
                      className="w-5 h-5 accent-[#F500FF] rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KEYBOARD SHORTCUTS (COMPLETE MANAGER) */}
          {activeTab === 'shortcuts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-white">Filter:</span>
                  {(['all', 'file', 'tools', 'comment', 'nav'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setShortcutFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                        shortcutFilter === cat
                          ? 'bg-[#F500FF] text-white shadow'
                          : 'bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {cat === 'all' ? 'All Shortcuts' : cat}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={shortcutSearch}
                    onChange={(e) => setShortcutSearch(e.target.value)}
                    placeholder="Search shortcuts..."
                    className="bg-[#221027] border border-white/10 rounded-xl px-3 py-1 text-xs text-white placeholder-gray-500 outline-none w-44"
                  />
                  <button
                    onClick={handleResetAllShortcuts}
                    className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] text-gray-400 hover:text-white transition"
                    title="Reset all shortcuts to factory defaults"
                  >
                    Reset All
                  </button>
                </div>
              </div>

              {editingShortcutId && (
                <div className="p-3 rounded-xl bg-[#F500FF]/15 border border-[#F500FF]/40 text-xs text-white flex items-center justify-between animate-pulse">
                  <span>
                    👉 Press the desired keyboard shortcut combination (e.g. <b>Ctrl+S</b>, <b>H</b>, <b>Shift+P</b>)...
                  </span>
                  <button
                    onClick={() => setEditingShortcutId(null)}
                    className="px-2 py-0.5 rounded bg-white/10 text-[11px] hover:bg-white/20"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Shortcuts Table / Card List */}
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {filteredShortcuts.map((sc) => {
                  const currentKey = getEffectiveShortcut(sc);
                  const isCustom = !!customShortcuts[sc.id];
                  const isRecording = editingShortcutId === sc.id;

                  return (
                    <div
                      key={sc.id}
                      tabIndex={isRecording ? 0 : -1}
                      onKeyDown={isRecording ? (e) => handleKeyDownRecording(e, sc.id) : undefined}
                      className={`flex items-center justify-between p-3 rounded-xl border transition ${
                        isRecording
                          ? 'bg-[#F500FF]/20 border-[#F500FF] ring-2 ring-[#F500FF]/50 outline-none'
                          : 'bg-[#190C1F] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-rounded text-lg text-[#F500FF]">{sc.icon}</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{sc.name}</span>
                            {isCustom && (
                              <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                Custom
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-gray-400 block">{sc.desc}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {isRecording ? (
                          <span className="px-3 py-1 rounded-lg bg-[#F500FF] text-black text-xs font-mono font-bold animate-pulse">
                            Press Key...
                          </span>
                        ) : (
                          <button
                            onClick={() => handleStartKeyRecord(sc.id)}
                            className="px-3 py-1 rounded-lg bg-[#25122B] hover:bg-[#F500FF]/25 border border-white/15 text-xs font-mono font-bold text-[#FFA6FF] transition flex items-center gap-1.5"
                            title="Click to reassign shortcut key"
                          >
                            <span>{currentKey}</span>
                            <span className="material-symbols-rounded text-xs opacity-60">edit</span>
                          </button>
                        )}

                        {isCustom && !isRecording && (
                          <button
                            onClick={() => handleResetSingleShortcut(sc.id)}
                            className="w-6 h-6 rounded flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-white/5 transition"
                            title="Reset to default key"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: GITHUB DEVELOPER INTEGRATION */}
          {activeTab === 'github' && (
            <div className="p-5 rounded-2xl border border-[#F500FF]/30 bg-gradient-to-r from-[#F500FF]/10 via-[#180C1D] to-emerald-500/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <svg className="w-5 h-5 text-[#F500FF]" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                  </svg>
                  <span>GitHub Developer Integration</span>
                </div>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Connected & Verified
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-3">
                  <img
                    src="./github-avatar.png"
                    alt="Tillu Sarkar Avatar"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://avatars.githubusercontent.com/theadarshvish6510';
                    }}
                    className="w-14 h-14 rounded-full border-2 border-[#F500FF] object-cover bg-black/40 shadow-lg shadow-[#F500FF]/30"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-white">Tillu Sarkar</span>
                      <span className="text-xs font-bold text-[#F500FF]">@theadarshvish6510</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-gray-300 font-mono">
                        Developer
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 flex items-center gap-2 flex-wrap mt-0.5">
                      <span>thetilludoggy6510@gmail.com</span>
                      <span>•</span>
                      <a
                        href="https://github.com/theadarshvish6510"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#FFA6FF] hover:underline font-medium inline-flex items-center gap-1"
                      >
                        github.com/theadarshvish6510
                        <span className="material-symbols-rounded text-xs">open_in_new</span>
                      </a>
                    </div>
                  </div>
                </div>

                <a
                  href="https://github.com/theadarshvish6510"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#F500FF] hover:bg-[#F500FF]/90 text-white text-xs font-bold shadow-lg shadow-[#F500FF]/25 flex items-center gap-2 transition"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 16 16">
                    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                  </svg>
                  <span>Open GitHub Profile</span>
                </a>
              </div>
            </div>
          )}

          {/* TAB 6: RESET & FACTORY DEFAULTS */}
          {activeTab === 'reset' && (
            <div className="bg-[#190C1F] p-4 rounded-2xl border border-red-500/30 space-y-3">
              <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-rounded text-base">warning</span>
                <span>Reset Settings to Defaults</span>
              </h3>

              <p className="text-xs text-gray-300">
                This will restore all studio preferences (theme, contrast, shape density, font, and custom keyboard shortcuts) back to default recommended values. Your saved PDF documents and annotations will NOT be deleted.
              </p>

              <button
                onClick={() => {
                  onResetSettings();
                  handleResetAllShortcuts();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition flex items-center gap-2"
              >
                <span className="material-symbols-rounded text-base">restart_alt</span>
                <span>Reset All Settings to Factory Default</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between flex-shrink-0">
          <button
            onClick={() => {
              onResetSettings();
              handleResetAllShortcuts();
            }}
            className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition"
          >
            <span className="material-symbols-rounded text-base">restart_alt</span>
            <span>Reset Defaults</span>
          </button>

          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-[#F500FF] hover:bg-[#F500FF]/90 text-white text-xs font-bold shadow-lg shadow-[#F500FF]/25 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
