export type ToolMode = 
  | 'select'
  | 'pen'
  | 'free_highlighter'
  | 'highlight_area'
  | 'highlight_text'
  | 'underline'
  | 'strikethrough'
  | 'callout'
  | 'note'
  | 'eraser'
  | 'snip'
  | 'text'
  | 'shape'
  | 'table'
  | 'neet_box'
  | 'whiteout';

export type ShapeType = 'rectangle' | 'circle' | 'line' | 'arrow' | 'star';
export type NeetBoxType = 'DPP Question' | 'Revision Question' | 'Conceptual Question';

export interface DrawPoint {
  x: number;
  y: number;
}

export interface DrawStroke {
  id: string;
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  opacity: number;
  points: DrawPoint[];
}

export interface BaseAnnotation {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextAnnotationItem extends BaseAnnotation {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  backgroundColor: string;
  bold?: boolean;
  italic?: boolean;
}

export interface StickyNoteItem extends BaseAnnotation {
  type: 'note';
  text: string;
  color: string;
  author: string;
  date: string;
  isMinimized?: boolean;
}

export interface CalloutItem extends BaseAnnotation {
  type: 'callout';
  text: string;
  color: string;
  tailX: number;
  tailY: number;
}

export interface ShapeItem extends BaseAnnotation {
  type: 'shape';
  shape: ShapeType;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
}

export interface TableItem extends BaseAnnotation {
  type: 'table';
  title: string;
  rows: number;
  cols: number;
  colorRole: string;
  data: string[][];
}

export interface ImageAnnotationItem extends BaseAnnotation {
  type: 'image';
  src: string;
  rotation?: number;
}

export interface NeetBoxItem extends BaseAnnotation {
  type: 'neet_box';
  boxType: NeetBoxType;
  headerColor: string;
  title: string;
  content: string;
}

export interface HighlightAreaItem extends BaseAnnotation {
  type: 'highlight_area' | 'whiteout';
  color: string;
}

export interface TextHighlightItem extends BaseAnnotation {
  type: 'text_highlight' | 'underline' | 'strikethrough';
  text: string;
  color: string;
}

export type AnyAnnotation = 
  | TextAnnotationItem 
  | StickyNoteItem 
  | CalloutItem 
  | ShapeItem 
  | TableItem 
  | ImageAnnotationItem 
  | NeetBoxItem 
  | HighlightAreaItem
  | TextHighlightItem;

export interface PageAnnotationState {
  strokes: DrawStroke[];
  annotations: AnyAnnotation[];
}

export interface PdfDocumentRecord {
  id: string;
  filename: string;
  totalPages: number;
  data: ArrayBuffer;
  lastAccessed: number;
  byteLength: number;
}

export interface AppSettings {
  mode: 'dark' | 'light';
  contrast: 'normal' | 'medium' | 'high';
  pureDark: boolean;
  blurMode: boolean;
  shapeDensity: 'full' | 'large' | 'medium' | 'small';
  themePreset: string;
  eyeCareTheme: 'none' | 'warm' | 'parchment' | 'sage' | 'vivid' | 'oled';
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor: string;
  font: string;
  tabTextColor: string;
  hideBottomNav: boolean;
  showPdfScrollbars: boolean;
  headerBtnFill: boolean;
  customShortcuts?: Record<string, string>;
}
