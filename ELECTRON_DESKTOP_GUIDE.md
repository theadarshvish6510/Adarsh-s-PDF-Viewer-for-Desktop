# Electron Desktop Application Guide — Adarsh's PDF Studio

This project is now fully configured as a standalone, production-ready **Electron Desktop Application**.

---

## 🚀 Quick Start Commands

### 1. Development Mode (ऐप को टेस्ट / रन करने के लिए)
```bash
npm run electron:dev
```
यह Electron की नेटिव डेस्कटॉप विंडो में ऐप को तुरंत लॉन्च कर देगा।

---

### 2. Standalone Portable `.exe` (सिंगल पोर्टेबल फाइल)
अगर आपको एक ऐसी `.exe` फाइल चाहिए जिसे बिना किसी इंस्टॉलेशन के सीधे डबल-क्लिक करके किसी भी Windows कंप्यूटर पर चलाया जा सके:

```bash
npm run electron:build:portable
```
बिल्ड पूरा होने के बाद आपकी पोर्टेबल ऐप फाइल यहां मिलेगी:
👉 `dist/Adarsh's PDF Studio.exe`

---

### 3. Windows Setup Installer (`.exe` इंस्टॉलर)
अगर आपको प्रॉपर Windows Setup Installer बनाना है जो Desktop Shortcut और Start Menu एंट्री बनाए:

```bash
npm run electron:build
```
इंस्टॉलर फाइल:
👉 `dist/Adarsh's PDF Studio Setup 1.0.0.exe`

---

## ⚡ मुख्य Electron आर्किटेक्चर फीचर्स

1. **Zero-White Flash Boot**:
   - विंडो का बैकग्राउंड कलर सीधे `#09030B` पर सेट है, जिससे ऐप खुलते समय कोई भी सफेद फ्लैश नहीं आता।
2. **Instant Native Save (`Ctrl+S`)**:
   - वेब ब्राउज़र की तरह कोई बार-बार "Save As" पॉपअप नहीं आता। Electron सीधे फाइल सिस्टम (`fs.promises.writeFile`) में उसी फाइल पर नया डेटा ओवरराइट कर देता है।
3. **Single-Instance Lock & File Association**:
   - यदि आप Windows Explorer में किसी भी PDF फाइल पर डबल-क्लिक करेंगे, तो वह सीधे खुले हुए ऐप के अंदर खुल जाएगी और दूसरी डुप्लीकेट विंडो नहीं बनेगी।
4. **Offline & High-Speed WASM**:
   - Google PDFium WebAssembly (`pdfium.wasm`) और Material Design 3 कंपोनेंट्स बिना इंटरनेट के 100% ऑफलाइन काम करते हैं।
