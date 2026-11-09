import React from 'react';

interface SnipModalProps {
  imageSrc: string | null;
  onClose: () => void;
  onInsertAsAnnotation: (src: string) => void;
  onToast: (msg: string) => void;
}

export const SnipModal: React.FC<SnipModalProps> = ({
  imageSrc,
  onClose,
  onInsertAsAnnotation,
  onToast
}) => {
  if (!imageSrc) return null;

  const downloadImage = () => {
    const a = document.createElement('a');
    a.href = imageSrc;
    a.download = `snip-${Date.now()}.png`;
    a.click();
    onToast('Snippet downloaded as image!');
  };

  const copyToClipboard = async () => {
    try {
      const res = await fetch(imageSrc);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      onToast('Snippet copied to clipboard!');
    } catch {
      onToast('Could not copy image to clipboard in this browser');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[16000] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-popover"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#180C1D] border border-white/20 rounded-3xl shadow-2xl p-5 select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
            <span className="material-symbols-rounded text-lg">crop</span>
            <span>Snipped Image Preview</span>
          </div>
          <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-white">✕</button>
        </div>

        <div className="bg-[#120817] p-2 rounded-2xl border border-white/10 max-h-72 overflow-auto flex items-center justify-center mb-4">
          <img src={imageSrc} alt="Snipped region" className="max-w-full max-h-64 object-contain rounded-lg" />
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              onInsertAsAnnotation(imageSrc);
              onClose();
              onToast('Inserted snippet as page annotation!');
            }}
            className="flex-1 py-2 px-3 rounded-xl bg-[#F500FF] hover:bg-[#F500FF]/90 text-white font-bold text-xs shadow-md shadow-[#F500FF]/30 transition"
          >
            Insert into Page
          </button>
          <button
            onClick={copyToClipboard}
            className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs transition"
          >
            Copy
          </button>
          <button
            onClick={downloadImage}
            className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-black font-bold text-xs transition"
          >
            Download
          </button>
        </div>
      </div>
    </div>
  );
};
