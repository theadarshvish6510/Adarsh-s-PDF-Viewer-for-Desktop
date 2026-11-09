import React from 'react';
import { PdfDocumentRecord } from '../../types';

interface MultiDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  documents: PdfDocumentRecord[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onDeleteDoc: (id: string) => void;
  onUploadNew: () => void;
}

export const MultiDocModal: React.FC<MultiDocModalProps> = ({
  isOpen,
  onClose,
  documents,
  activeDocId,
  onSelectDoc,
  onDeleteDoc,
  onUploadNew
}) => {
  if (!isOpen) return null;

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      className="fixed inset-0 z-[15000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-popover"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#180C1D] border border-white/20 rounded-3xl shadow-2xl p-6 select-none flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#F500FF]/20 border border-[#F500FF]/40 flex items-center justify-center text-[#F500FF]">
              <span className="material-symbols-rounded text-2xl">file_copy</span>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Document Manager</h2>
              <p className="text-xs text-gray-400">
                Switch, manage, and store multiple PDF files ({documents.length} loaded)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition"
          >
            ✕
          </button>
        </div>

        {/* Active Document Callout Banner */}
        {(() => {
          const activeDoc = documents.find(d => d.id === activeDocId);
          if (!activeDoc) return null;
          return (
            <div className="mt-3 p-3 rounded-2xl bg-gradient-to-r from-[#F500FF]/20 via-[#9C27B0]/20 to-transparent border border-[#F500FF]/40 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-rounded text-xl text-[#F500FF]">verified</span>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#F500FF] block">
                    Currently Open PDF / वर्तमान खुली फ़ाइल
                  </span>
                  <span className="text-xs font-black text-white truncate block">
                    {activeDoc.filename}
                  </span>
                </div>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#F500FF] text-white text-[10px] font-extrabold shadow-sm">
                Open Now
              </span>
            </div>
          );
        })()}

        {/* Document List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-2.5">
          {documents.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-xs">
              No documents stored yet.
            </div>
          ) : (
            documents.map((doc) => {
              const isActive = doc.id === activeDocId;
              return (
                <div
                  key={doc.id}
                  onClick={() => onSelectDoc(doc.id)}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition cursor-pointer ${
                    isActive
                      ? 'bg-[#F500FF]/15 border-[#F500FF] shadow-lg shadow-[#F500FF]/10'
                      : 'bg-[#120817] border-white/10 hover:border-white/20 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="material-symbols-rounded text-2xl text-[#F500FF]">
                      picture_as_pdf
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-white truncate max-w-[240px]">
                        {doc.filename}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {doc.totalPages} {doc.totalPages === 1 ? 'page' : 'pages'} • {formatFileSize(doc.byteLength)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isActive ? (
                      <span className="px-2.5 py-1 rounded-full bg-[#F500FF] text-white text-[10px] font-bold">
                        Active
                      </span>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDoc(doc.id);
                        }}
                        className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] font-semibold transition"
                      >
                        Open
                      </button>
                    )}

                    {documents.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteDoc(doc.id);
                        }}
                        className="p-1 rounded-full text-rose-400 hover:bg-rose-500/20 transition"
                        title="Delete Document"
                      >
                        <span className="material-symbols-rounded text-lg">delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-white/10 flex items-center justify-between">
          <button
            onClick={() => {
              onClose();
              onUploadNew();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F500FF] hover:bg-[#F500FF]/90 text-white text-xs font-bold shadow-lg shadow-[#F500FF]/25 transition"
          >
            <span className="material-symbols-rounded text-base">upload_file</span>
            <span>Upload New PDF</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
