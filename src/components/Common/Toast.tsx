import React from 'react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[20000] px-5 py-2.5 rounded-full bg-[#1A0E20]/95 backdrop-blur-md border border-[#F500FF]/40 text-white text-xs font-semibold shadow-2xl flex items-center gap-2 animate-popover pointer-events-none">
      <span className="w-2 h-2 rounded-full bg-[#F500FF] animate-pulse"></span>
      <span>{message}</span>
    </div>
  );
};
