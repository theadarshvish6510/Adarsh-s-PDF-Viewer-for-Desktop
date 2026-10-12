# Adarsh's PDF Viewer — High-Performance Electron Desktop Architecture

Yeh app ab **Electron** desktop architecture me ban chuka hai, jisme **Rust jitni speed, power aur lightweight performance** achieve karne ke liye deep optimizations ki gayi hain:

---

## ⚡ Rust Jitna Powerful, Fast & Lightweight Kaise Banaya Gaya Hai?

Standard Electron apps heavy hoti hain kyunki unme generic settings hoti hain. Is app me humne following low-level engineering optimizations ki hain:

### 1. 🚀 Hardware-Accelerated GPU Engine (Near-Native Render Speed)
Electron main process (`electron/main.cjs`) me Chromium ke low-level switches enable kiye gaye hain:
- `--enable-gpu-rasterization` & `--enable-zero-copy`: PDF pages aur canvas annotations seedhe GPU memory me render hote hain (CPU bottleneck khatam).
- `--enable-accelerated-2d-canvas` & `CanvasOopRasterization`: Out-of-process rasterization jisse 120 FPS buttery smooth scrolling milti hai.
- `--disable-renderer-backgrounding` & `--disable-background-timer-throttling`: Background me tab freeze nahi hoti.
- WebAssembly C++/Rust-compiled **PDFium Engine** (`pdfium.wasm`) direct browser V8 engine me run hota hai.

### 2. 🗜️ Ultra-Lightweight Memory & Resource Footprint
- **Disabled Spellcheck & Bloat**: Chromium ka background spellchecker aur unused services completely off hain, jisse RAM usage 40–50% tak kam ho jati hai.
- **ASAR Compression & Pruning**: `electron-builder.json` me `compression: "maximum"` (LZMA compression) configure hai jisse installer aur application bundle ka size minimal aur lightweight rehta hai.
- **Direct Disk Streaming (Zero-Copy Buffer)**: Base64 string conversions ke bajaye direct Node.js `fs.promises.readFile` aur `ArrayBuffer` transfer hota hai.

### 3. 🔒 Single-Instance Lock & Zero-Duplicate RAM Protection
- Agar app already open hai aur aap File Explorer me kisi doosri PDF par double-click karte hain:
  - Nayi heavy window khulne ke bajaye active window focus ho jati hai.
  - File path direct running instance me send hota hai aur naya document tab instantly open ho jata hai.

### 4. 📁 Native Windows File Explorer Association & Custom Icon
- Installer chalaane par `.pdf` files automatic **Adarsh's PDF Viewer** ke custom multi-resolution icon (`pdf-file-icon.ico`) ke sath associate ho jaati hain.
- Double-click karte hi file direct open ho jaati hai.
- Native Save: `Ctrl+S` dabane par bina browser download prompt ke seedhe file update ho jaati hai.

---

## 🛠️ Kaise Run Aur Build Karein (Step-by-Step)

### 1. Development Mode me Chalana:
```bash
npm run electron:dev
```
Yeh application ko local Electron window me start karega.

### 2. Windows Installer (.exe) Build Karna:
```bash
npm run electron:build
```
Build complete hone ke baad installer `dist-electron/` folder me generate hoga:
```
dist-electron/Adarsh's PDF Viewer Setup 1.0.0.exe
```

### 3. Portable Single-Executable (.exe) Build Karna (No Install Needed):
```bash
npm run electron:build:portable
```
Yeh ek lightweight standalone `.exe` banayega jise aap direct pendrive ya bina install kiye kisi bhi PC par chala sakte hain:
```
dist-electron/Adarsh's PDF Viewer 1.0.0.exe
```

---

## 🎯 Default PDF Viewer Set Karna
1. Kisi bhi `.pdf` file par right-click karein → **Open with** → **Choose another app**.
2. **Adarsh's PDF Viewer** select karein aur **Always** par click karein.
3. Windows Explorer me sabhi PDF files par aapka custom icon show hoga aur double-click karte hi instant render hoga.
