<div align="center">

<!-- Animated Gradient Header Wave (Matches App Theme: Violet -> Slate -> Cyan) -->
<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:8A2BE2,50:364468,100:00F5FF&height=180&section=header&text=Adarsh%20PDF%20Studio&fontSize=46&fontColor=FFFFFF&fontAlignY=38&desc=AM%20PDF%20Studio%20%E2%80%A2%20v2.3.6%20%E2%80%A2%20Next-Gen%20Material%20Design%203%20PDF%20Workstation&descAlignY=60&descSize=16&animation=fadeIn" alt="Adarsh PDF Studio Banner" />

<br />

<!-- Official App Icon -->
<a href="https://github.com/theadarshvish6510">
  <img src="./icon-512.png" alt="Adarsh PDF Studio Official App Icon" width="132" height="132" />
</a>

<h1>Adarsh's PDF Viewer (AM PDF Studio) <sup>v2.3.6</sup></h1>

<!-- Dynamic Typing Subtitle -->
<a href="https://github.com/theadarshvish6510">
  <img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=700&size=20&duration=2600&pause=900&color=00F5FF&center=true&vCenter=true&width=680&lines=Ultra-Smooth+Offline+PDF.js+%2B+PDFium+WASM+Engine;Built+with+Material+Design+3+%26+100%25+Rounded+Google+Sans+Flex;Smart+Background+Watcher+%2B+Custom+Notification+Banner;Designed+for+NEET+%2F+JEE+Power+Study+%26+Deep+Focus" alt="Typing Animation" />
</a>

<br />

<!-- Version & Tech Badges -->
<p>
  <img src="https://img.shields.io/badge/Version-2.3.6-8A2BE2?style=for-the-badge&logo=semanticrelease&logoColor=white" alt="Version 2.3.6" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Web%20PWA-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Platform" />
  <img src="https://img.shields.io/badge/Electron-Desktop%20App-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/Offline-100%25%20Bundled-00C853?style=for-the-badge&logo=checkmarx&logoColor=white" alt="Offline Ready" />
  <img src="https://img.shields.io/badge/UI-Material%20Design%203-00F5FF?style=for-the-badge&logo=materialdesign&logoColor=black" alt="Material 3" />
</p>

<!-- Quick Jump Navigation -->
<p>
  <a href="#-visual-showcase"><b>Visual Showcase</b></a> •
  <a href="#-key-features"><b>Features</b></a> •
  <a href="#-architecture-flow"><b>Architecture</b></a> •
  <a href="#-keyboard-shortcuts"><b>Shortcuts</b></a> •
  <a href="#-tech-stack"><b>Tech Stack</b></a> •
  <a href="#-getting-started"><b>Install & Build</b></a> •
  <a href="#-about-the-developer"><b>Developer & Graphs</b></a>
</p>

</div>

---

## ✨ Why Adarsh PDF Studio?

**Adarsh PDF Studio (AM PDF Studio) v2.3.6** is a lightning-fast, **offline-first** Material Design 3 PDF viewer, annotator, and study workstation crafted for students, researchers, and desktop power users. It combines **instant local rendering** (`pdf.js` + `PDFium WASM` + bundled `cmaps`—zero CDN dependency errors), **fluid connected pill controls**, **eye-care reading themes**, **smart background PDF detection**, and **full desktop integration** in one sleek app.

> **Default Signature Theme Palette**
> ![Primary](https://img.shields.io/badge/Primary-rgb(138,%2043,%20226)-8A2BE2?style=flat-square)
> ![Secondary](https://img.shields.io/badge/Secondary-rgb(54,%2068,%20104)-364468?style=flat-square)
> ![Accent](https://img.shields.io/badge/Accent-rgb(0,%20245,%20255)-00F5FF?style=flat-square)

---

## 🖼️ Visual Showcase

<div align="center">

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./icon-512.png" alt="App Icon" width="110" /><br />
      <b>Official App Icon</b><br />
      <sub>Taskbar, Window, Shortcut & Notifications</sub>
    </td>
    <td align="center" width="33%">
      <img src="./pdf-file-icon-256.png" alt="PDF File Icon" width="110" /><br />
      <b>PDF File Explorer Icon</b><br />
      <sub>Separate icon for <code>.pdf</code> files in Windows</sub>
    </td>
    <td align="center" width="33%">
      <img src="./am-loading-animation.webp" alt="AM Loading Animation" width="110" /><br />
      <b>AM Loading Animation</b><br />
      <sub>Smooth custom launch & document loader</sub>
    </td>
  </tr>
</table>

</div>

---

## 🚀 Key Features

### ⚡ Core PDF Engine & Stability
- **100% Offline-Bundled PDF Engine** — Local `pdf.min.js`, `pdf.worker.min.js`, `cmaps/`, and `PDFium WASM` ensure PDFs always open cleanly, even completely offline or after weeks of cache expiration.
- **Ultra-Smooth Scrolling** — Intelligent render concurrency queue, deferred text-layer painting, and memory-safe canvas eviction for lag-free scrolling on large PDFs.
- **Multi-Document Session** — Open, switch, and manage multiple PDF files simultaneously with persistent **IndexedDB** storage.
- **100% Rounded Google Sans Flex** — Crisp variable typography locked to `ROND 100` across the entire interface.

### 🎨 Design & Reading Modes
- **Material Design 3 Connected Pill UI** — Matching connected button groups across the top header, bottom navigation bar, calculator, timer, and mini preview.
- **Custom Primary, Secondary & Accent Colors** — Personalize your entire workspace effortlessly.
- **Eye-Care Reading Themes** — Default Dark/Light, Warm Sepia, Parchment, Sage, Vivid High-Contrast, and **Pure OLED Black (`#000000`)**.
- **Automatic Kiosk Mode** — Opens PDFs distraction-free in fullscreen; press **`Esc`** anytime to exit cleanly.

### 🧠 Study, Exam & Annotation Suite
- **Drawing & Highlighting** — Freehand Pen, Highlighter Pen, Box Area Highlighter, Text Span Highlighter, Underline, Strikethrough, and Eraser White-out.
- **NEET / JEE Study Boxes** — Insert styled **DPP Box**, **Revision Box**, and **Conceptual Box** containers with custom badges and colors.
- **Rich Notes & Math** — Sticky Notes with **KaTeX/LaTeX** formula rendering, Callout speech bubbles, Custom Text Boxes, Geometric Shapes, and Editable Tables.
- **Silent Tools Menu**:
  - **Cropper (Snip Tool)** — Drag to crop any area and **auto-save directly** into the PDF's source folder (no Save As popup).
  - **Page Down** — Silently saves the currently visible full page straight into the PDF's source folder.
- **Built-in Productivity Widgets** — Floating **Scientific Calculator** (full physical keyboard support), **Pixel / Pomodoro Focus Timer**, **Rough Pad**, and **Mini Preview**.

### 🖥️ Smart Desktop Integration
- **Background PDF Watcher + Custom Banner** — Detects newly arriving `.pdf` files in Downloads/Desktop/Documents and pops a sleek **custom dark bottom-right banner** (*"APViewer detect a new pdf file"*) with app icon, PDF name, folder location, **Folder** button, **Open** button, Settings shortcut, and **2-second auto-dismiss** (pauses on hover)—no annoying OS system notification!
- **Test Notification Preview** — Preview the exact custom notification banner anytime right from **Settings**.
- **Customizable Right-Click Context Menu** — Right-click any PDF page for instant quick tools; **add, remove, or reorder** items anytime in **Settings → Right-Click Context Menu** (supports arrow buttons & drag-and-drop).
- **Separate App & PDF Icons** — Displays the main app icon on taskbar/shortcuts/windows while keeping the dedicated PDF document icon inside Windows File Explorer.
- **Default `.pdf` File Association** — Registers cleanly with Windows on install and startup.
- **Automatic GitHub Update Checker** — Notifies users on every launch with a professional release popup until they install the newer version published on GitHub.

---

## 🧩 Architecture Flow

```mermaid
flowchart LR
    A[User / Windows Explorer] -->|Opens .pdf| B[Electron Desktop Shell]
    B --> C[APViewer React + M3 UI]
    C --> D[Offline PDF.js + PDFium WASM]
    D --> E[IndexedDB Local Persistence]
    B --> F[Background Folder Watcher]
    F -->|New PDF Found| G[Custom 2s APViewer Banner]
    G -->|Open / Folder / Settings| B
    B --> H[GitHub Releases Checker]
    H -->|Newer Version| I[Professional Update Popup]
```

---

## ⌨️ Keyboard Shortcuts

| Action | Shortcut | Action | Shortcut |
| :--- | :---: | :--- | :---: |
| **Next / Previous Page** | `→` / `←` | **First / Last Page** | `Home` / `End` |
| **Select Tool** | `V` | **Freehand Pen** | `P` |
| **Highlighter Pen** | `Shift + H` | **Area Highlighter** | `B` |
| **Text Highlight** | `H` | **Eraser** | `E` |
| **Cropper (Auto-Save)** | `X` | **Sticky Note** | `Alt + S` |
| **DPP Box** | `Alt + D` | **Revision Box** | `Alt + R` |
| **Conceptual Box** | `Alt + C` | **Calculator** | `Alt + K` |
| **Rough Pad** | `Alt + N` | **Mini Preview** | `M` |
| **Fit Width / Height** | `Ctrl + 9` / `Ctrl + 8` | **Exit Kiosk Mode** | `Esc` |

---

## 🛠️ Tech Stack

<div align="center">

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-191970?style=for-the-badge&logo=electron&logoColor=white)
![PDF.js](https://img.shields.io/badge/PDF.js-Offline_Bundled-E34F26?style=for-the-badge&logo=adobeacrobatreader&logoColor=white)
![KaTeX](https://img.shields.io/badge/KaTeX-Math_Engine-3298DC?style=for-the-badge)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)

</div>

---

## 📦 Getting Started

### Run Locally (Web / Dev)
```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Build production bundles & sync offline PDF assets
npm run build
```

### Run & Package Desktop App (Windows)
```bash
# Launch Electron desktop preview
npm run electron:dev

# Build Windows NSIS installer (.exe)
npm run electron:build

# Build Windows Portable executable (.exe)
npm run electron:build:portable
```

---

## 👨‍💻 About the Developer

<div align="center">

<table>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/theadarshvish6510">
        <img src="./github-avatar.png" alt="Tillu Sarkar (Adarsh)" width="120" height="120" />
      </a>
    </td>
    <td>
      <h3>Tillu Sarkar (Adarsh)</h3>
      <p><b>Creator of Adarsh PDF Studio (AM PDF Studio)</b><br />
      Passionate builder focused on high-performance desktop apps, Material Design 3 interfaces, offline-first study tools, and smooth user experiences.</p>
      <p>
        <a href="https://github.com/theadarshvish6510"><img src="https://img.shields.io/badge/GitHub-@theadarshvish6510-181717?style=flat-square&logo=github" alt="GitHub" /></a>
        <a href="mailto:thetilludoggy6510@gmail.com"><img src="https://img.shields.io/badge/Email-thetilludoggy6510@gmail.com-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email" /></a>
      </p>
    </td>
  </tr>
</table>

<br />

### 📊 Live GitHub Stats & Coding Graphs

<p align="center">
  <img height="175" src="https://github-readme-stats.vercel.app/api?username=theadarshvish6510&show_icons=true&theme=tokyonight&bg_color=09030B&border_color=8A2BE2&title_color=00F5FF&icon_color=8A2BE2&text_color=F8E6FA&hide_border=false" alt="GitHub Stats" />
  <img height="175" src="https://github-readme-stats.vercel.app/api/top-langs/?username=theadarshvish6510&layout=compact&theme=tokyonight&bg_color=09030B&border_color=8A2BE2&title_color=00F5FF&text_color=F8E6FA&hide_border=false" alt="Top Languages" />
</p>

<p align="center">
  <img src="https://streak-stats.demolab.com/?user=theadarshvish6510&theme=tokyonight&background=09030B&border=8A2BE2&stroke=364468&ring=00F5FF&fire=8A2BE2&currStreakNum=00F5FF&sideNums=F8E6FA&currStreakLabel=00F5FF&sideLabels=F8E6FA&dates=B8B8D1" alt="GitHub Streak" />
</p>

<p align="center">
  <img width="100%" src="https://github-readme-activity-graph.vercel.app/graph?username=theadarshvish6510&bg_color=09030B&color=F8E6FA&line=8A2BE2&point=00F5FF&area=true&area_color=8A2BE2&hide_border=false" alt="GitHub Contribution Activity Graph" />
</p>

</div>

---

<div align="center">

### ⭐ If you like **Adarsh PDF Studio**, consider giving the repository a **Star**!

<img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:00F5FF,50:364468,100:8A2BE2&height=110&section=footer" alt="Footer Wave" />

</div>
