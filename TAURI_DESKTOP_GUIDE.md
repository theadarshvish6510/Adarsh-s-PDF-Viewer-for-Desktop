# AM PDF Studio — Native Tauri + Rust Desktop App Guide

Yeh app ab poori tarike se **Tauri v2 + Rust** native desktop architecture ke sath taiyar hai.

---

## 🌟 Key Features Built for Native Desktop

1. **Rust Native Backend (`src-tauri/src/lib.rs` & `src-tauri/src/main.rs`)**:
   - Ultra-fast native file reading & writing (`read_pdf_file`, `save_pdf_file`).
   - Single-instance process management: jab aap file explorer me kisi doosri PDF pe double click karenge to nayi window khulne ke bajaye wahi app focus me aakar naya PDF load karegi.
   - Command-line argument parsing: Windows File Explorer se pass hone wali PDF file ka path direct detect hota hai.

2. **Windows File Explorer Custom PDF Icon (`pdf-file-icon.ico`)**:
   - **Custom Multi-Resolution Icon Resource**: `16x16`, `24x24`, `32x32`, `48x48`, `64x64`, `128x128`, aur `256x256` ka proper `.ico` file generate ho chuka hai.
   - **NSIS Installer Hook (`src-tauri/nsis/custom_installer.nsh`)**:
     Jab aap Windows installer chalayenge, yeh automatic Windows Registry me `AdarshPDFStudio.pdf` ProgID banayega aur uska `DefaultIcon` seedhe `pdf-file-icon.ico` par point karega:
     ```registry
     [HKEY_CURRENT_USER\Software\Classes\AdarshPDFStudio.pdf\DefaultIcon]
     @="C:\\Program Files\\AM PDF Studio\\pdf-file-icon.ico,0"
     ```
   - **Windows Shell Notification**: Installation ke baad `SHChangeNotify` call hota hai jisse Windows Explorer ka icon cache turant refresh ho jata hai.

3. **Portable Registry File (`register-pdf-file-icon.reg`)**:
   - Agar aap bina installer ke directly `.exe` chalana chahte hain, to bas is file par right-click karke **Merge** kar sakte hain.

---

## 🛠️ How to Build & Run on Your PC (Windows)

### Prerequisites:
1. **Node.js** (v18+)
2. **Rust & Cargo** (Download from [rustup.rs](https://rustup.rs))
3. Windows C++ Build Tools (Visual Studio Community me "Desktop development with C++")

### 1. Development Mode me Chalana:
```bash
npm install
npm run desktop:dev
```
Yeh dev server start karega aur native Windows desktop window me app open ho jayegi.

### 2. Final Release .exe / Installer Build Karna:
```bash
npm run desktop:build
```
Build complete hone ke baad aapka installer yahan generate hoga:
```
src-tauri/target/release/bundle/nsis/AM PDF Studio_1.0.0_x64-setup.exe
```

---

## 🎯 Default App Kaise Banayein & Icon Kaise Dikhega

1. **Installer run karke app install karein**:
   `AM PDF Studio_1.0.0_x64-setup.exe` par double click karke install karein.

2. **Default App Set Karein**:
   - Kisi bhi `.pdf` file par right click karein → **Open with** → **Choose another app**.
   - **AM PDF Studio** select karein aur **Always** par click karein.
   - Ya fir Windows **Settings** → **Apps** → **Default apps** → Search `.pdf` → Set **AM PDF Studio** as default.

3. **File Explorer Result**:
   - Windows File Explorer me sabhi `.pdf` files par default generic Adobe/Edge icon ke badle aapka custom **`pdf-file-icon`** dikhne lagega!
   - Kisi bhi `.pdf` file par double click karte hi woh seedhe AM PDF Studio me instant open aur render ho jayegi.
