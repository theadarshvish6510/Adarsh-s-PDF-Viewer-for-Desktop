import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Header } from './components/Header/Header';
import { Workspace } from './components/Workspace/Workspace';
import { BottomNav } from './components/BottomNav/BottomNav';
import { Toast } from './components/Common/Toast';
import { MultiDocModal } from './components/Dialogs/MultiDocModal';
import { SettingsModal } from './components/Dialogs/SettingsModal';
import { RoughPad } from './components/Dialogs/RoughPad';
import { Calculator } from './components/Dialogs/Calculator';
import { PomodoroTimer } from './components/Dialogs/PomodoroTimer';
import { MiniPreview } from './components/Dialogs/MiniPreview';

import { pdfService } from './services/pdfService';
import { storageService } from './services/storage';
import { createDefaultSamplePdf } from './services/samplePdf';
import {
  ToolMode,
  ShapeType,
  NeetBoxType,
  PageAnnotationState,
  PdfDocumentRecord,
  AppSettings,
  TextAnnotationItem,
  StickyNoteItem,
  CalloutItem,
  ShapeItem,
  TableItem,
  ImageAnnotationItem,
  NeetBoxItem
} from './types';

const DEFAULT_SETTINGS: AppSettings = {
  mode: 'light',
  contrast: 'normal',
  pureDark: false,
  blurMode: true,
  shapeDensity: 'full',
  themePreset: 'custom',
  eyeCareTheme: 'none',
  primaryColor: '#8A2BE2',
  secondaryColor: '#364468',
  tertiaryColor: '#00F5FF',
  font: 'Google Sans Flex',
  tabTextColor: '#FFFFFF',
  hideBottomNav: false,
  showPdfScrollbars: true,
  headerBtnFill: true
};

export const App: React.FC = () => {
  // Navigation & Tool State
  const [activeTab, setActiveTab] = useState<'home' | 'comment' | 'tools'>('home');
  const [toolMode, setToolMode] = useState<ToolMode>('select');

  // Drawing config
  const [penColor, setPenColor] = useState('#e056fd');
  const [penWidth, setPenWidth] = useState(3);
  const [hlColor, setHlColor] = useState('#ffeb3b');
  const [hlWidth, setHlWidth] = useState(18);

  // Documents & PDF State
  const [documents, setDocuments] = useState<PdfDocumentRecord[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>('');
  const [activeDocBytes, setActiveDocBytes] = useState<Uint8Array | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [scale, setScale] = useState(1.15);
  const [rotation, setRotation] = useState(0);

  // Annotations map per page
  const [pageStates, setPageStates] = useState<Record<number, PageAnnotationState>>({});
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);

  // History stack for Undo / Redo
  const [historyStack, setHistoryStack] = useState<Array<{ pageStates: Record<number, PageAnnotationState>; rotation: number }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ pageStates: Record<number, PageAnnotationState>; rotation: number }>>([]);

  // Studio Settings
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...storageService.getSavedSettings()
  }));

  // Modals & Panels
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMultiDocOpen, setIsMultiDocOpen] = useState(false);
  const [isRoughPadOpen, setIsRoughPadOpen] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [isMiniPreviewOpen, setIsMiniPreviewOpen] = useState(false);
  const activePdfNativePathRef = useRef<string>('');

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Apply visual theme tokens to HTML root
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mode', settings.mode);
    root.removeAttribute('data-contrast');
    root.setAttribute('data-puredark', settings.pureDark ? 'true' : 'false');
    root.setAttribute('data-blurmode', settings.blurMode ? 'true' : 'false');

    root.style.setProperty('--md-sys-color-primary', settings.primaryColor);
    root.style.setProperty('--md-sys-color-secondary', settings.secondaryColor);
    root.style.setProperty('--md-sys-color-tertiary', settings.tertiaryColor);
    root.style.setProperty('--md-sys-color-accent', settings.tertiaryColor);
    root.style.setProperty('--md-sys-color-battery-accent', settings.tertiaryColor);
    root.style.setProperty('--glass-border-glow', `${settings.primaryColor}55`);
    root.style.setProperty('--md-sys-font-family', settings.font);
  }, [settings]);

  // Global Esc handler to exit Kiosk / Fullscreen Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isCalculatorOpen) return;
      if (isSettingsOpen) {
        setIsSettingsOpen(false);
        return;
      }
      const api = (window as any).electronAPI;
      if (api?.setKioskMode) {
        api.setKioskMode(false).catch(() => {});
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCalculatorOpen, isSettingsOpen]);

  // Load document list from IndexedDB on initial mount
  useEffect(() => {
    const initStorage = async () => {
      try {
        const storedDocs = await storageService.getAllDocuments();
        if (storedDocs && storedDocs.length > 0) {
          setDocuments(storedDocs);
          await loadDocumentRecord(storedDocs[0]);
        } else {
          // Generate default sample document
          const sampleBytes = createDefaultSamplePdf();
          const sampleRecord: PdfDocumentRecord = {
            id: `doc_${Date.now()}`,
            filename: "Adarsh's Physics & Math Studio Notes.pdf",
            totalPages: 3,
            data: sampleBytes.buffer as ArrayBuffer,
            lastAccessed: Date.now(),
            byteLength: sampleBytes.byteLength
          };
          await storageService.saveDocument(sampleRecord);
          setDocuments([sampleRecord]);
          await loadDocumentRecord(sampleRecord);
        }
      } catch (err) {
        console.warn('Initial storage load fallback:', err);
        const sampleBytes = createDefaultSamplePdf();
        const sampleRecord: PdfDocumentRecord = {
          id: `doc_${Date.now()}`,
          filename: "Adarsh's Physics & Math Studio Notes.pdf",
          totalPages: 3,
          data: sampleBytes.buffer as ArrayBuffer,
          lastAccessed: Date.now(),
          byteLength: sampleBytes.byteLength
        };
        setDocuments([sampleRecord]);
        await loadDocumentRecord(sampleRecord);
      }
    };

    initStorage();
  }, []);

  // Helper to load a document record into the viewer
  const loadDocumentRecord = async (docRecord: PdfDocumentRecord, preloadedPdf?: PDFDocumentProxy) => {
    try {
      const safeBuffer = docRecord.data.slice(0);
      setActiveDocId(docRecord.id);
      setActiveDocBytes(new Uint8Array(safeBuffer));

      const loadedPdf = preloadedPdf || await pdfService.loadDocument(new Uint8Array(docRecord.data.slice(0)));
      setPdfDoc((prevDoc) => {
        if (prevDoc && prevDoc !== loadedPdf && typeof prevDoc.destroy === 'function') {
          Promise.resolve(prevDoc.destroy()).catch(() => {});
        }
        return loadedPdf;
      });
      setTotalPages(loadedPdf.numPages);
      setCurrentPage(1);

      // Load saved annotations for this document in parallel instead of sequential awaits
      const pageNumbers = Array.from({ length: loadedPdf.numPages }, (_, idx) => idx + 1);
      const savedList = await Promise.all(
        pageNumbers.map((p) => storageService.getAnnotations(docRecord.id, p).catch(() => null))
      );
      const loadedStates: Record<number, PageAnnotationState> = {};
      pageNumbers.forEach((p, idx) => {
        loadedStates[p] = savedList[idx] || { strokes: [], annotations: [] };
      });
      setPageStates(loadedStates);
      setHistoryStack([]);
      setRedoStack([]);

      // Auto-launch Kiosk Mode whenever a PDF is opened
      const api = (window as any).electronAPI;
      if (api?.setKioskMode) {
        api.setKioskMode(true).catch(() => {});
      } else if (!document.fullscreenElement && document.fullscreenEnabled) {
        document.documentElement.requestFullscreen().catch(() => {});
      }

      showToast(`Loaded "${docRecord.filename}" (${loadedPdf.numPages} pages)`);
    } catch (e) {
      console.error('Failed to load document:', e);
      showToast('Error loading PDF document.');
    }
  };

  // Update annotations on a specific page
  const handleUpdatePageState = (pageNum: number, newState: PageAnnotationState) => {
    // Record history for undo
    setHistoryStack((prev) => [...prev.slice(-20), { pageStates, rotation }]);
    setRedoStack([]);

    const updated = {
      ...pageStates,
      [pageNum]: newState
    };
    setPageStates(updated);

    // Save to IndexedDB asynchronously
    if (activeDocId) {
      storageService.saveAnnotations(activeDocId, pageNum, newState);
    }
  };

  // Undo & Redo
  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const previous = historyStack[historyStack.length - 1];
    setRedoStack((prev) => [...prev, { pageStates, rotation }]);
    setHistoryStack((prev) => prev.slice(0, -1));
    setPageStates(previous.pageStates);
    setRotation(previous.rotation);
    showToast('Undo performed');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistoryStack((prev) => [...prev, { pageStates, rotation }]);
    setRedoStack((prev) => prev.slice(0, -1));
    setPageStates(next.pageStates);
    setRotation(next.rotation);
    showToast('Redo performed');
  };

  // Zoom & View Adjustments
  const handleFitWidth = () => {
    const screenWidth = window.innerWidth;
    const standardPageWidth = 600;
    const targetScale = Math.min(2.5, Math.max(0.6, (screenWidth - 80) / standardPageWidth));
    setScale(parseFloat(targetScale.toFixed(2)));
    showToast(`Fit Width: ${Math.round(targetScale * 100)}%`);
  };

  const handleFitHeight = () => {
    const screenHeight = window.innerHeight;
    const standardPageHeight = 840;
    const targetScale = Math.min(2.0, Math.max(0.5, (screenHeight - 140) / standardPageHeight));
    setScale(parseFloat(targetScale.toFixed(2)));
    showToast(`Fit Height: ${Math.round(targetScale * 100)}%`);
  };

  const handleRotate = () => {
    setHistoryStack((prev) => [...prev.slice(-20), { pageStates, rotation }]);
    setRedoStack([]);
    const newRot = (rotation + 90) % 360;
    setRotation(newRot);
    showToast(`Rotated page to ${newRot}°`);
  };

  // Navigate and scroll smoothly to target page
  const handleJumpToPage = useCallback((pageNum: number) => {
    const clamped = Math.max(1, Math.min(totalPages, pageNum));
    setCurrentPage(clamped);
    const pageEl = document.querySelector(`[data-page-number="${clamped}"]`) as HTMLElement | null;
    if (pageEl) {
      pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [totalPages]);

  // Direct Save / Export PDF
  const handleSavePdf = async () => {
    if (!activeDocBytes) return;
    showToast('Exporting & saving flattened PDF...');
    try {
      const pageDims: Record<number, { width: number; height: number }> = {};
      for (let p = 1; p <= totalPages; p++) {
        const el = document.querySelector(`[data-page-number="${p}"]`) as HTMLElement | null;
        if (el) {
          pageDims[p] = { width: el.clientWidth || 600, height: el.clientHeight || 800 };
        }
      }
      const exportedBytes = await pdfService.exportAnnotatedPdf(
        activeDocBytes,
        pageStates,
        pageDims
      );
      const blob = new Blob([exportedBytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const currentDoc = documents.find((d) => d.id === activeDocId);
      const filename = currentDoc ? currentDoc.filename.replace(/\.pdf$/i, '') : 'document';
      a.download = `${filename}-annotated.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('PDF downloaded successfully!');
    } catch (e) {
      console.error('Save PDF error:', e);
      showToast('Error exporting PDF');
    }
  };

  // Import New PDF
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    try {
      showToast(`Importing ${file.name}...`);
      const api = (window as any).electronAPI;
      const nativePath = api?.getPathForFile ? api.getPathForFile(file) : ((file as any).path || '');
      if (nativePath) {
        activePdfNativePathRef.current = nativePath;
        api?.watchFolderForPdfs?.(nativePath).catch(() => {});
      }
      const rawBuffer = await file.arrayBuffer();
      const safeBuffer = rawBuffer.slice(0);
      const loadedDoc = await pdfService.loadDocument(new Uint8Array(rawBuffer));

      const newRecord: PdfDocumentRecord = {
        id: `doc_${Date.now()}`,
        filename: file.name,
        totalPages: loadedDoc.numPages,
        data: safeBuffer,
        lastAccessed: Date.now(),
        byteLength: safeBuffer.byteLength
      };

      setDocuments((prev) => [newRecord, ...prev]);
      await loadDocumentRecord(newRecord, loadedDoc);
      storageService.saveDocument(newRecord).catch((err) => {
        console.warn('Background saveDocument warning:', err);
      });
    } catch (err) {
      console.error('Import error:', err);
      showToast('Failed to open PDF file');
    }
    e.target.value = '';
  };

  // Import Image Annotation
  const handleImageImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const src = uploadEvent.target?.result as string;
      if (!src) return;

      const newImageAnno: ImageAnnotationItem = {
        id: `img_${Date.now()}`,
        pageNumber: currentPage,
        type: 'image',
        src,
        x: 60,
        y: 80,
        width: 180,
        height: 140
      };

      const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
      handleUpdatePageState(currentPage, {
        ...currentState,
        annotations: [...currentState.annotations, newImageAnno]
      });
      showToast('Image inserted onto page!');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Calculate placement inside the user's current viewport on the active page
  const getVisibleViewportPlacement = (elemWidth = 200, elemHeight = 120) => {
    const workspace = document.querySelector('main') || document.documentElement;
    const pageEl = document.querySelector(`[data-page-number="${currentPage}"]`) as HTMLElement;
    if (!pageEl || !workspace) {
      return { x: 60, y: 80 };
    }

    const wsRect = workspace.getBoundingClientRect();
    const pageRect = pageEl.getBoundingClientRect();

    const visibleTop = Math.max(pageRect.top, wsRect.top);
    const visibleBottom = Math.min(pageRect.bottom, wsRect.bottom);
    const visibleLeft = Math.max(pageRect.left, wsRect.left);
    const visibleRight = Math.min(pageRect.right, wsRect.right);

    let clientCenterY = visibleTop + (visibleBottom - visibleTop) / 2;
    let clientCenterX = visibleLeft + (visibleRight - visibleLeft) / 2;

    if (visibleBottom <= visibleTop) {
      clientCenterY = wsRect.top + wsRect.height / 2;
    }
    if (visibleRight <= visibleLeft) {
      clientCenterX = wsRect.left + wsRect.width / 2;
    }

    const relY = Math.max(20, (clientCenterY - pageRect.top - (elemHeight * scale) / 2) / scale);
    const relX = Math.max(20, (clientCenterX - pageRect.left - (elemWidth * scale) / 2) / scale);

    return {
      x: Math.round(relX),
      y: Math.round(relY)
    };
  };

  // Insert Text Annotation
  const handleAddText = () => {
    const { x, y } = getVisibleViewportPlacement(160, 36);
    const newText: TextAnnotationItem = {
      id: `text_${Date.now()}`,
      pageNumber: currentPage,
      type: 'text',
      text: 'Click to edit text...',
      x,
      y,
      width: 160,
      height: 36,
      fontSize: 14,
      fontFamily: settings.font,
      color: settings.mode === 'light' ? '#000000' : '#ffffff',
      backgroundColor: settings.mode === 'light' ? 'rgba(255,255,255,0.9)' : 'rgba(26,14,32,0.9)'
    };
    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newText]
    });
    setSelectedAnnotationId(newText.id);
    showToast('Text box added');
  };

  // Insert Shape Annotation
  const handleAddShape = (shape: ShapeType) => {
    const w = shape === 'line' || shape === 'arrow' ? 140 : 120;
    const h = shape === 'line' || shape === 'arrow' ? 80 : 80;
    const { x, y } = getVisibleViewportPlacement(w, h);
    const newShape: ShapeItem = {
      id: `shape_${Date.now()}`,
      pageNumber: currentPage,
      type: 'shape',
      shape,
      x,
      y,
      width: w,
      height: h,
      strokeColor: '#F500FF',
      fillColor: shape === 'rectangle' || shape === 'circle' ? 'rgba(245, 0, 255, 0.12)' : 'transparent',
      strokeWidth: 3
    };
    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newShape]
    });
    setSelectedAnnotationId(newShape.id);
    showToast(`Added ${shape} shape`);
  };

  // Insert Table Annotation
  const handleAddTable = (rows: number, cols: number, title: string) => {
    const data: string[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: string[] = [];
      for (let c = 0; c < cols; c++) {
        row.push(r === 0 ? `Header ${c + 1}` : `Data ${r},${c + 1}`);
      }
      data.push(row);
    }

    const tWidth = Math.min(420, cols * 75);
    const tHeight = Math.min(260, rows * 36);
    const { x, y } = getVisibleViewportPlacement(tWidth, tHeight);

    const newTable: TableItem = {
      id: `table_${Date.now()}`,
      pageNumber: currentPage,
      type: 'table',
      title,
      rows,
      cols,
      colorRole: settings.primaryColor,
      data,
      x,
      y,
      width: tWidth,
      height: tHeight
    };

    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newTable]
    });
    setSelectedAnnotationId(newTable.id);
    showToast('Table inserted');
  };

  // Insert Callout Annotation
  const handleAddCallout = () => {
    const { x, y } = getVisibleViewportPlacement(170, 60);
    const newCallout: CalloutItem = {
      id: `callout_${Date.now()}`,
      pageNumber: currentPage,
      type: 'callout',
      text: 'Important concept to review!',
      x,
      y,
      width: 170,
      height: 60,
      color: '#E0E7FF',
      tailX: 90,
      tailY: 155
    };
    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newCallout]
    });
    setSelectedAnnotationId(newCallout.id);
    showToast('Callout box added');
  };

  // Insert Sticky Note
  const handleAddStickyNote = () => {
    const { x, y } = getVisibleViewportPlacement(180, 120);
    const newNote: StickyNoteItem = {
      id: `note_${Date.now()}`,
      pageNumber: currentPage,
      type: 'note',
      text: 'Study note: key formula & derivation.',
      x,
      y,
      width: 180,
      height: 120,
      color: '#FEF08A',
      author: 'Class Notes',
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newNote]
    });
    setSelectedAnnotationId(newNote.id);
    showToast('Sticky note added');
  };

  // Insert NEET Question Box
  const handleAddNeetBox = (boxType: NeetBoxType) => {
    let color = '#ef4444';
    if (boxType === 'Revision Question') color = '#10b981';
    if (boxType === 'Conceptual Question') color = '#3b82f6';

    const newBox: NeetBoxItem = {
      id: `neet_${Date.now()}`,
      pageNumber: currentPage,
      type: 'neet_box',
      boxType,
      headerColor: color,
      title: `${boxType} #1`,
      content: 'Write problem statement, options, or hints here...',
      x: 50,
      y: 90,
      width: 280,
      height: 140
    };
    const currentState = pageStates[currentPage] || { strokes: [], annotations: [] };
    handleUpdatePageState(currentPage, {
      ...currentState,
      annotations: [...currentState.annotations, newBox]
    });
    setSelectedAnnotationId(newBox.id);
    showToast(`Added ${boxType} box`);
  };

  // Cycle eye-care reading themes
  const handleCycleEyeCareTheme = () => {
    const themes: AppSettings['eyeCareTheme'][] = ['none', 'warm', 'parchment', 'sage', 'vivid', 'oled'];
    const idx = themes.indexOf(settings.eyeCareTheme);
    const nextTheme = themes[(idx + 1) % themes.length];
    const newSettings = { ...settings, eyeCareTheme: nextTheme };
    setSettings(newSettings);
    storageService.saveSettings(newSettings);
    showToast(`Eye-Care Theme: ${nextTheme.toUpperCase()}`);
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      showToast('Fullscreen Mode On (Press Esc to exit)');
    } else {
      document.exitFullscreen().catch(() => {});
      showToast('Exited Fullscreen');
    }
  };

  const savePngSilentlyToPdfFolder = async (pngDataUrl: string, fileName: string) => {
    const api = (window as any).electronAPI;
    if (api?.saveImageToSourceFolder) {
      try {
        const res = await api.saveImageToSourceFolder({
          pdfFilePath: activePdfNativePathRef.current || '',
          fileName,
          pngDataUrl
        });
        if (res?.success) {
          showToast(`Saved directly to PDF folder: ${res.fileName || fileName}`);
          return;
        }
      } catch (err) {
        console.warn('Silent save IPC warning:', err);
      }
    }
    const a = document.createElement('a');
    a.download = fileName;
    a.href = pngDataUrl;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Saved: ${fileName}`);
  };

  // Cropper selection capture — silently saves directly to PDF's source folder (zero Save As prompt)
  const handleSnipComplete = async (rect: { x: number; y: number; width: number; height: number }) => {
    const canvas = document.createElement('canvas');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const mainEl = document.querySelector('main');
      const pageEl = document.querySelector(`[data-page-number="${currentPage}"]`) as HTMLElement | null;
      if (mainEl && pageEl) {
        const mainRect = mainEl.getBoundingClientRect();
        const pageRect = pageEl.getBoundingClientRect();
        const cropX = (mainRect.left + rect.x) - pageRect.left;
        const cropY = (mainRect.top + rect.y) - pageRect.top;

        const canvases = pageEl.querySelectorAll('canvas');
        canvases.forEach((srcCanvas) => {
          const scaleX = srcCanvas.width / (pageRect.width || 1);
          const scaleY = srcCanvas.height / (pageRect.height || 1);
          try {
            ctx.drawImage(
              srcCanvas,
              cropX * scaleX,
              cropY * scaleY,
              rect.width * scaleX,
              rect.height * scaleY,
              0,
              0,
              canvas.width,
              canvas.height
            );
          } catch (err) {
            console.warn('Snip canvas draw error:', err);
          }
        });
      }
    }
    const dataUrl = canvas.toDataURL('image/png');
    const baseName = (currentDocName || 'Document').replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*]+/g, '_');
    const fileName = `${baseName}_Crop_Page${currentPage}_${Date.now()}.png`;
    setToolMode('select');
    await savePngSilentlyToPdfFolder(dataUrl, fileName);
  };

  // Page Down — silently captures and saves ONLY the currently visible full page into the PDF's source folder
  const handlePageDown = async () => {
    const pageEl = document.querySelector(`[data-page-number="${currentPage}"]`) as HTMLElement | null;
    if (!pageEl) {
      showToast('No visible PDF page to save');
      return;
    }
    const canvases = Array.from(pageEl.querySelectorAll('canvas'));
    const primaryCanvas = canvases[0];
    if (!primaryCanvas || primaryCanvas.width <= 0 || primaryCanvas.height <= 0) {
      showToast('Current page is still rendering');
      return;
    }
    const out = document.createElement('canvas');
    out.width = primaryCanvas.width;
    out.height = primaryCanvas.height;
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      canvases.forEach((c) => {
        if (c.width <= 0 || c.height <= 0) return;
        try {
          ctx.drawImage(c, 0, 0, out.width, out.height);
        } catch (err) {
          console.warn('Page Down canvas merge error:', err);
        }
      });
    }
    const dataUrl = out.toDataURL('image/png');
    const baseName = (currentDocName || 'Document').replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*]+/g, '_');
    const fileName = `${baseName}_Page_${currentPage}.png`;
    await savePngSilentlyToPdfFolder(dataUrl, fileName);
  };

  const currentDocName = documents.find((d) => d.id === activeDocId)?.filename || '';

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[var(--md-sys-color-background)] text-[var(--md-sys-color-on-background)] font-sans antialiased">
      {/* Ambient ambient glow */}
      <div className="ambient-mesh" />

      {/* Hidden PDF file uploader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handlePdfUpload}
      />

      {/* Header Navigation & Toolbars */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        toolMode={toolMode}
        setToolMode={setToolMode}
        docCount={documents.length}
        currentDocName={currentDocName}
        onImportClick={() => fileInputRef.current?.click()}
        onImageImport={handleImageImport}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyStack.length > 0}
        canRedo={redoStack.length > 0}
        onFitWidth={handleFitWidth}
        onFitHeight={handleFitHeight}
        onRotate={handleRotate}
        onSavePdf={handleSavePdf}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenMultiDoc={() => setIsMultiDocOpen(true)}
        penColor={penColor}
        setPenColor={setPenColor}
        penWidth={penWidth}
        setPenWidth={setPenWidth}
        hlColor={hlColor}
        setHlColor={setHlColor}
        hlWidth={hlWidth}
        setHlWidth={setHlWidth}
        onAddText={handleAddText}
        onAddShape={handleAddShape}
        onAddTable={handleAddTable}
        onAddCallout={handleAddCallout}
        onAddStickyNote={handleAddStickyNote}
        onAddNeetBox={handleAddNeetBox}
        onToggleRoughPad={() => setIsRoughPadOpen(!isRoughPadOpen)}
        onToggleTimer={() => setIsTimerOpen(!isTimerOpen)}
        onToggleCalculator={() => setIsCalculatorOpen(!isCalculatorOpen)}
        onToggleMiniPreview={() => setIsMiniPreviewOpen(!isMiniPreviewOpen)}
        onPageDown={handlePageDown}
      />

      {/* Full Workspace with Continuous Pages */}
      <Workspace
        pdfDoc={pdfDoc}
        totalPages={totalPages}
        scale={scale}
        rotation={rotation}
        toolMode={toolMode}
        penColor={penColor}
        penWidth={penWidth}
        hlColor={hlColor}
        hlWidth={hlWidth}
        pageStates={pageStates}
        onUpdatePageState={handleUpdatePageState}
        selectedAnnotationId={selectedAnnotationId}
        setSelectedAnnotationId={setSelectedAnnotationId}
        eyeCareTheme={settings.eyeCareTheme}
        onPageIntersect={(pageNum) => setCurrentPage(pageNum)}
        onTextActionToast={showToast}
        onSnipComplete={handleSnipComplete}
        showScrollbars={settings.showPdfScrollbars}
      />

      {/* Floating Bottom Navigation */}
      <BottomNav
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handleJumpToPage}
        scale={scale}
        onScaleChange={(s) => setScale(s)}
        onFitWidth={handleFitWidth}
        eyeCareTheme={settings.eyeCareTheme}
        onCycleEyeCareTheme={handleCycleEyeCareTheme}
        onToggleFullscreen={handleToggleFullscreen}
        hidden={settings.hideBottomNav}
      />

      {/* Dialogs and Modals */}
      <MultiDocModal
        isOpen={isMultiDocOpen}
        onClose={() => setIsMultiDocOpen(false)}
        documents={documents}
        activeDocId={activeDocId}
        onSelectDoc={async (id) => {
          const doc = documents.find((d) => d.id === id);
          if (doc) {
            await loadDocumentRecord(doc);
            setIsMultiDocOpen(false);
          }
        }}
        onDeleteDoc={async (id) => {
          await storageService.deleteDocument(id);
          const remaining = documents.filter((d) => d.id !== id);
          setDocuments(remaining);
          if (activeDocId === id && remaining.length > 0) {
            await loadDocumentRecord(remaining[0]);
          }
          showToast('Document deleted');
        }}
        onUploadNew={() => fileInputRef.current?.click()}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(newVals) => {
          const updated = { ...settings, ...newVals };
          setSettings(updated);
          storageService.saveSettings(updated);
        }}
        onResetSettings={() => {
          setSettings(DEFAULT_SETTINGS);
          storageService.saveSettings(DEFAULT_SETTINGS);
          showToast('Settings reset to defaults');
        }}
      />

      <RoughPad isOpen={isRoughPadOpen} onClose={() => setIsRoughPadOpen(false)} />
      <Calculator isOpen={isCalculatorOpen} onClose={() => setIsCalculatorOpen(false)} />
      <PomodoroTimer isOpen={isTimerOpen} onClose={() => setIsTimerOpen(false)} />
      <MiniPreview
        isOpen={isMiniPreviewOpen}
        onClose={() => setIsMiniPreviewOpen(false)}
        pdfDoc={pdfDoc}
        currentPage={currentPage}
        onPageSelect={handleJumpToPage}
      />

      {/* Toast Feedback */}
      <Toast message={toastMessage} />
    </div>
  );
};

export default App;
