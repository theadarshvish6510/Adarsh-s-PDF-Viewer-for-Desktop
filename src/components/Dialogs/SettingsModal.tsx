import React, { useState } from 'react';
import { AppSettings } from '../../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onResetSettings: () => void;
}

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
  { id: 'hl_tool', name: 'Highlighter Pen', desc: 'Draw straight clean horizontal highlights', category: 'tools', defaultKey: 'Shift+H', icon: 'ink_highlighter' },
  { id: 'hl_area', name: 'Highlight Area (Hl-Area)', desc: 'Persistent rectangle area highlighter', category: 'tools', defaultKey: 'B', icon: 'highlight' },
  { id: 'hl_text', name: 'Text Highlight (Hl-Text)', desc: 'Persistent text word highlighter', category: 'tools', defaultKey: 'H', icon: 'format_ink_highlighter' },
  { id: 'eraser', name: 'Eraser Tool', desc: 'Erase annotations or strokes', category: 'tools', defaultKey: 'E', icon: 'ink_eraser' },
  { id: 'snip', name: 'Cropper / Snip Tool', desc: 'Crop area and auto-save directly to PDF folder', category: 'tools', defaultKey: 'X', icon: 'crop' },
  { id: 'page_down', name: 'Page Down (Current Page Save)', desc: 'Silently save currently visible page to PDF folder', category: 'tools', defaultKey: 'Alt+Shift+D', icon: 'download_for_offline' },
  { id: 'sticky_note', name: 'Post-it Sticky Note', desc: 'Add note with LaTeX/KaTeX support', category: 'comment', defaultKey: 'Alt+S', icon: 'sticky_note_2' },
  { id: 'roughpad', name: 'Rough Pad Scratchpad', desc: 'Handy floating calculation canvas', category: 'comment', defaultKey: 'Alt+N', icon: 'gesture' },
  { id: 'calculator', name: 'Scientific Calculator', desc: 'Floating calculator with full keyboard support', category: 'comment', defaultKey: 'Alt+K', icon: 'calculate' },
  { id: 'mini_preview', name: 'Mini Preview Window', desc: 'Independent page inspection window', category: 'nav', defaultKey: 'M', icon: 'preview' },
  { id: 'fit_width', name: 'Fit Page Width', desc: 'Match PDF width to screen', category: 'nav', defaultKey: 'Ctrl+9', icon: 'fit_screen' },
  { id: 'fit_height', name: 'Fit Page Height', desc: 'Match PDF height to screen', category: 'nav', defaultKey: 'Ctrl+8', icon: 'height' },
  { id: 'next_page', name: 'Next Page', desc: 'Navigate to following page', category: 'nav', defaultKey: 'ArrowRight', icon: 'navigate_next' },
  { id: 'prev_page', name: 'Previous Page', desc: 'Navigate to previous page', category: 'nav', defaultKey: 'ArrowLeft', icon: 'navigate_before' }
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

  // Reuse Home screen's exact rounded-full control group & button design
  const homeGroupCls = 'flex items-center bg-[#221027] rounded-full p-0.5 border border-white/10';
  const homeBtnCls = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap ${
      active
        ? 'bg-[var(--md-sys-color-primary)] text-white shadow'
        : 'text-gray-200 hover:bg-white/10 hover:text-white'
    }`;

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
            <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-outline)] flex items-center justify-center text-[var(--md-sys-color-primary)]">
              <span className="material-symbols-rounded text-2xl">tune</span>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>Studio Settings & Customization</span>
                <span className="text-[11px] font-bold text-[var(--md-sys-color-tertiary)]">v2.3.6</span>
              </h2>
              <p className="text-xs text-gray-400">Version 2.3.6 • Colors • Appearance • Shortcuts • Workspace</p>
            </div>
          </div>
          <div className={homeGroupCls}>
            <button onClick={onClose} className={homeBtnCls(false)} title="Close Settings">
              <span className="material-symbols-rounded text-base">close</span>
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Category Navigation reusing Home control panel pill bar */}
        <div className="flex items-center gap-2 overflow-x-auto py-3 border-b border-white/10 flex-shrink-0 scrollbar-none">
          <div className={homeGroupCls}>
            <button onClick={() => setActiveTab('appearance')} className={homeBtnCls(activeTab === 'appearance')}>
              <span className="material-symbols-rounded text-base">palette</span>
              <span>Appearance</span>
            </button>
            <button onClick={() => setActiveTab('typography')} className={homeBtnCls(activeTab === 'typography')}>
              <span className="material-symbols-rounded text-base">text_fields</span>
              <span>Font</span>
            </button>
            <button onClick={() => setActiveTab('workspace')} className={homeBtnCls(activeTab === 'workspace')}>
              <span className="material-symbols-rounded text-base">view_stream</span>
              <span>Workspace</span>
            </button>
            <button onClick={() => setActiveTab('shortcuts')} className={homeBtnCls(activeTab === 'shortcuts')}>
              <span className="material-symbols-rounded text-base">keyboard</span>
              <span>Shortcuts</span>
            </button>
            <button onClick={() => setActiveTab('github')} className={homeBtnCls(activeTab === 'github')}>
              <span className="material-symbols-rounded text-base">person</span>
              <span>GitHub</span>
            </button>
            <button onClick={() => setActiveTab('reset')} className={homeBtnCls(activeTab === 'reset')}>
              <span className="material-symbols-rounded text-base">restart_alt</span>
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {/* TAB 1: APPEARANCE */}
          {activeTab === 'appearance' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">brightness_medium</span>
                  <span>Display & Theme Modes</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                    <div>
                      <span className="text-xs font-bold text-white block">Theme Mode</span>
                      <span className="text-[11px] text-gray-400">Light / Dark UI theme</span>
                    </div>
                    <div className={homeGroupCls}>
                      <button onClick={() => onUpdateSettings({ mode: 'light' })} className={homeBtnCls(settings.mode === 'light')}>
                        <span className="material-symbols-rounded text-sm">light_mode</span>
                        <span>Light</span>
                      </button>
                      <button onClick={() => onUpdateSettings({ mode: 'dark' })} className={homeBtnCls(settings.mode === 'dark')}>
                        <span className="material-symbols-rounded text-sm">dark_mode</span>
                        <span>Dark</span>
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
                      className="w-5 h-5 accent-[var(--md-sys-color-primary)] rounded cursor-pointer"
                    />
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
                      className="w-5 h-5 accent-[var(--md-sys-color-primary)] rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Primary, Secondary, and Tertiary / Battery Accent Colors */}
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-rounded text-base">format_paint</span>
                    <span>Theme Colors (Primary • Secondary • Tertiary / Accent)</span>
                  </h3>
                  <div className={homeGroupCls}>
                    <button
                      onClick={() =>
                        onUpdateSettings({
                          primaryColor: '#8A2BE2',
                          secondaryColor: '#364468',
                          tertiaryColor: '#00F5FF'
                        })
                      }
                      className={homeBtnCls(false)}
                    >
                      <span className="material-symbols-rounded text-sm">restart_alt</span>
                      <span>Reset Colors</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="flex items-center justify-between bg-[#221027] p-3 rounded-xl border border-white/5">
                    <div>
                      <span className="text-xs text-white font-semibold block">Primary</span>
                      <span className="text-[10px] text-gray-400 font-mono">{settings.primaryColor}</span>
                    </div>
                    <input
                      type="color"
                      value={settings.primaryColor}
                      onChange={(e) => onUpdateSettings({ primaryColor: e.target.value })}
                      className="w-8 h-8 rounded-full border-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#221027] p-3 rounded-xl border border-white/5">
                    <div>
                      <span className="text-xs text-white font-semibold block">Secondary</span>
                      <span className="text-[10px] text-gray-400 font-mono">{settings.secondaryColor}</span>
                    </div>
                    <input
                      type="color"
                      value={settings.secondaryColor}
                      onChange={(e) => onUpdateSettings({ secondaryColor: e.target.value })}
                      className="w-8 h-8 rounded-full border-none cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#221027] p-3 rounded-xl border border-white/5">
                    <div>
                      <span className="text-xs text-white font-semibold block">Tertiary / Accent</span>
                      <span className="text-[10px] text-gray-400 font-mono">{settings.tertiaryColor}</span>
                    </div>
                    <input
                      type="color"
                      value={settings.tertiaryColor}
                      onChange={(e) => onUpdateSettings({ tertiaryColor: e.target.value })}
                      className="w-8 h-8 rounded-full border-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TYPOGRAPHY */}
          {activeTab === 'typography' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider flex items-center gap-1.5">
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
                    className="bg-[#120716] text-white text-xs font-semibold border border-white/15 rounded-full px-3 py-1.5 outline-none min-w-[180px]"
                  >
                    {FONTS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WORKSPACE & EYE CARE */}
          {activeTab === 'workspace' && (
            <div className="space-y-4">
              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-rounded text-base">visibility</span>
                  <span>Eye Care Reading Themes</span>
                </h3>

                <div className="flex flex-wrap gap-2">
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
                      className={homeBtnCls(settings.eyeCareTheme === item.key)}
                    >
                      <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: item.color }} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#190C1F] p-4 rounded-2xl border border-white/10 space-y-3">
                <h3 className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider flex items-center gap-1.5">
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
                      className="w-5 h-5 accent-[var(--md-sys-color-primary)] rounded cursor-pointer"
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
                      className="w-5 h-5 accent-[var(--md-sys-color-primary)] rounded cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-[#221027]/70 border border-white/5">
                  <div>
                    <span className="text-xs font-bold text-white block">PDF Detection Notification</span>
                    <span className="text-[11px] text-gray-400">Preview the custom &quot;APViewer detect a new pdf file&quot; banner</span>
                  </div>
                  <div className={homeGroupCls}>
                    <button
                      type="button"
                      onClick={() => {
                        const w = window as unknown as {
                          testPdfNotificationPreview?: () => void;
                          electronAPI?: { testPdfNotification?: () => Promise<unknown> };
                        };
                        if (typeof w.testPdfNotificationPreview === 'function') {
                          w.testPdfNotificationPreview();
                        } else if (w.electronAPI && typeof w.electronAPI.testPdfNotification === 'function') {
                          w.electronAPI.testPdfNotification().catch(() => {});
                        }
                      }}
                      className={homeBtnCls(false)}
                    >
                      <span className="material-symbols-rounded text-sm">notifications_active</span>
                      <span>Test Notification</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KEYBOARD SHORTCUTS */}
          {activeTab === 'shortcuts' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className={homeGroupCls}>
                  {(['all', 'file', 'tools', 'comment', 'nav'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setShortcutFilter(cat)}
                      className={homeBtnCls(shortcutFilter === cat)}
                    >
                      <span className="capitalize">{cat === 'all' ? 'All' : cat}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={shortcutSearch}
                    onChange={(e) => setShortcutSearch(e.target.value)}
                    placeholder="Search shortcuts..."
                    className="bg-[#221027] border border-white/10 rounded-full px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none w-44"
                  />
                  <div className={homeGroupCls}>
                    <button onClick={handleResetAllShortcuts} className={homeBtnCls(false)}>
                      <span className="material-symbols-rounded text-sm">restart_alt</span>
                      <span>Reset All</span>
                    </button>
                  </div>
                </div>
              </div>

              {editingShortcutId && (
                <div className="p-3 rounded-xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-outline)] text-xs text-white flex items-center justify-between">
                  <span>
                    Press the desired keyboard shortcut combination (e.g. <b>Ctrl+S</b>, <b>H</b>, <b>Shift+P</b>)...
                  </span>
                  <button
                    onClick={() => setEditingShortcutId(null)}
                    className={homeBtnCls(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}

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
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] outline-none'
                          : 'bg-[#190C1F] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-rounded text-lg text-[var(--md-sys-color-primary)]">{sc.icon}</span>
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
                          <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary)] text-white text-xs font-mono font-bold">
                            Press Key...
                          </span>
                        ) : (
                          <div className={homeGroupCls}>
                            <button
                              onClick={() => handleStartKeyRecord(sc.id)}
                              className={homeBtnCls(false)}
                              title="Click to reassign shortcut key"
                            >
                              <span className="font-mono">{currentKey}</span>
                              <span className="material-symbols-rounded text-xs opacity-70">edit</span>
                            </button>
                            {isCustom && (
                              <button
                                onClick={() => handleResetSingleShortcut(sc.id)}
                                className={homeBtnCls(false)}
                                title="Reset to default key"
                              >
                                <span className="material-symbols-rounded text-xs">restart_alt</span>
                              </button>
                            )}
                          </div>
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
            <div className="p-5 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[#190C1F] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white uppercase tracking-wider">GitHub Developer Integration</span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
                  Connected
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="./github-avatar.png"
                    alt="Tillu Sarkar Avatar"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://avatars.githubusercontent.com/theadarshvish6510';
                    }}
                    className="w-14 h-14 rounded-full border-2 border-[var(--md-sys-color-primary)] object-cover bg-black/40"
                  />
                  <div>
                    <div className="text-base font-extrabold text-white">Tillu Sarkar <span className="text-xs text-[var(--md-sys-color-tertiary)]">@theadarshvish6510</span></div>
                    <div className="text-xs text-gray-400">github.com/theadarshvish6510</div>
                  </div>
                </div>
                <div className={homeGroupCls}>
                  <a
                    href="https://github.com/theadarshvish6510"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={homeBtnCls(true)}
                  >
                    <span className="material-symbols-rounded text-sm">open_in_new</span>
                    <span>Open GitHub</span>
                  </a>
                </div>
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
                This will restore all studio preferences (theme colors, font, and custom keyboard shortcuts) back to default recommended values. Your saved PDF documents and annotations will NOT be deleted.
              </p>

              <div className="inline-flex bg-[#221027] rounded-full p-0.5 border border-red-500/30">
                <button
                  onClick={() => {
                    onResetSettings();
                    handleResetAllShortcuts();
                  }}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
                >
                  <span className="material-symbols-rounded text-base">restart_alt</span>
                  <span>Reset All Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer reusing Home pill control group */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between flex-shrink-0">
          <div className={homeGroupCls}>
            <button
              onClick={() => {
                onResetSettings();
                handleResetAllShortcuts();
              }}
              className={homeBtnCls(false)}
            >
              <span className="material-symbols-rounded text-base">restart_alt</span>
              <span>Reset Defaults</span>
            </button>
          </div>

          <div className={homeGroupCls}>
            <button onClick={onClose} className={homeBtnCls(true)}>
              <span className="material-symbols-rounded text-base">check</span>
              <span>Done</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
