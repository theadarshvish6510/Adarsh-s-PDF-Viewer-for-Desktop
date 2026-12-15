import React, { useState, useEffect, useCallback } from 'react';

interface CalculatorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Calculator: React.FC<CalculatorProps> = ({ isOpen, onClose }) => {
  const [display, setDisplay] = useState('0');
  const [isRad, setIsRad] = useState(true);

  const append = useCallback((char: string) => {
    setDisplay((prev) => {
      if (char === '.') {
        const cleanPrev = prev === 'Error' ? '0' : prev;
        const currentToken = cleanPrev.split(/[+\-*/×÷()]/).pop() || '';
        if (currentToken.includes('.')) return cleanPrev;
        return currentToken === '' ? `${cleanPrev}0.` : `${cleanPrev}.`;
      }
      if (prev === '0' || prev === 'Error') {
        if (['+', '-', '*', '/', '×', '÷'].includes(char)) {
          return prev === 'Error' ? '0' : `0${char}`;
        }
        return char;
      }
      return prev + char;
    });
  }, []);

  const clear = useCallback(() => setDisplay('0'), []);

  const backspace = useCallback(() => {
    setDisplay((prev) => {
      if (prev.length <= 1 || prev === 'Error') return '0';
      return prev.slice(0, -1);
    });
  }, []);

  const calculate = useCallback(() => {
    setDisplay((prev) => {
      if (!prev || prev === 'Error') return '0';
      try {
        const expr = prev
          .replace(/×/g, '*')
          .replace(/÷/g, '/')
          .replace(/π/g, 'Math.PI');
        const evaluated = Function(`"use strict"; return (${expr})`)();
        return typeof evaluated === 'number' && Number.isFinite(evaluated)
          ? parseFloat(evaluated.toFixed(12)).toString()
          : 'Error';
      } catch {
        return 'Error';
      }
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key;
      const code = e.code || '';

      if ((k >= '0' && k <= '9') || /^Numpad[0-9]$/.test(code)) {
        e.preventDefault();
        e.stopPropagation();
        append(k >= '0' && k <= '9' ? k : code.replace('Numpad', ''));
        return;
      }
      if (k === '.' || code === 'NumpadDecimal') {
        e.preventDefault();
        e.stopPropagation();
        append('.');
        return;
      }
      if (k === '+' || code === 'NumpadAdd') { e.preventDefault(); e.stopPropagation(); append('+'); return; }
      if (k === '-' || code === 'NumpadSubtract') { e.preventDefault(); e.stopPropagation(); append('-'); return; }
      if (k === '*' || code === 'NumpadMultiply') { e.preventDefault(); e.stopPropagation(); append('×'); return; }
      if (k === '/' || code === 'NumpadDivide') { e.preventDefault(); e.stopPropagation(); append('÷'); return; }
      if (k === '(' || k === ')') { e.preventDefault(); e.stopPropagation(); append(k); return; }
      if (k === 'Enter' || k === '=' || code === 'NumpadEnter') {
        e.preventDefault();
        e.stopPropagation();
        calculate();
        return;
      }
      if (k === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        backspace();
        return;
      }
      if (k === 'Delete' || k === 'c' || k === 'C') {
        e.preventDefault();
        e.stopPropagation();
        clear();
        return;
      }
      if (k === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (display !== '0') {
          clear();
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, display, append, backspace, calculate, clear, onClose]);

  if (!isOpen) return null;

  const applyFunc = (func: string) => {
    try {
      const val = parseFloat(display);
      if (isNaN(val)) return;

      let res = 0;
      const angle = isRad ? val : (val * Math.PI) / 180;

      if (func === 'sin') res = Math.sin(angle);
      else if (func === 'cos') res = Math.cos(angle);
      else if (func === 'tan') res = Math.tan(angle);
      else if (func === 'sq') res = Math.pow(val, 2);
      else if (func === 'cb') res = Math.pow(val, 3);
      else if (func === 'sqrt') res = Math.sqrt(val);
      else if (func === 'log') res = Math.log10(val);
      else if (func === 'ln') res = Math.log(val);

      setDisplay(Number.isFinite(res) ? parseFloat(res.toFixed(8)).toString() : 'Error');
    } catch {
      setDisplay('Error');
    }
  };

  const btnBase =
    'p-2 bg-[var(--md-sys-color-primary)] text-white hover:bg-[var(--md-sys-color-secondary)] hover:rounded-full hover:shadow-md transition-all duration-300 active:opacity-90 flex items-center justify-center';
  const leftBtn = `${btnBase} rounded-l-full rounded-r-lg`;
  const midBtn = `${btnBase} rounded-lg`;
  const rightBtn = `${btnBase} rounded-r-full rounded-l-lg`;

  return (
    <div className="fixed top-20 right-6 z-50 w-72 bg-[#1A0E20]/95 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-4 select-none animate-popover">
      {/* Head */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs font-bold text-white">
        <div className="flex items-center gap-1.5 text-[var(--md-sys-color-tertiary)]">
          <span className="material-symbols-rounded text-base">calculate</span>
          <span>Scientific Calculator</span>
        </div>
        <button
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-secondary)] text-white flex items-center justify-center transition-all duration-300"
          title="Close"
        >
          <span className="material-symbols-rounded text-sm">close</span>
        </button>
      </div>

      {/* Display */}
      <div className="w-full bg-[#120817] p-2.5 rounded-xl border border-white/10 text-right text-lg font-mono font-bold text-white overflow-x-auto mb-3">
        {display}
      </div>

      {/* Keypad Grid — only buttons styled with Home screen button design */}
      <div className="grid grid-cols-5 gap-1 text-xs font-bold text-white">
        <button onClick={() => setIsRad(!isRad)} className={`${leftBtn} text-[11px]`}>
          {isRad ? 'Rad' : 'Deg'}
        </button>
        <button onClick={() => applyFunc('sin')} className={midBtn}>sin</button>
        <button onClick={() => applyFunc('cos')} className={midBtn}>cos</button>
        <button onClick={() => applyFunc('tan')} className={midBtn}>tan</button>
        <button onClick={clear} className={rightBtn}>C</button>

        <button onClick={() => applyFunc('sq')} className={leftBtn}>x²</button>
        <button onClick={() => applyFunc('cb')} className={midBtn}>x³</button>
        <button onClick={() => applyFunc('sqrt')} className={midBtn}>√</button>
        <button onClick={() => applyFunc('log')} className={midBtn}>log</button>
        <button onClick={() => append('÷')} className={rightBtn}>÷</button>

        <button onClick={() => append('π')} className={leftBtn}>π</button>
        <button onClick={() => append('7')} className={midBtn}>7</button>
        <button onClick={() => append('8')} className={midBtn}>8</button>
        <button onClick={() => append('9')} className={midBtn}>9</button>
        <button onClick={() => append('×')} className={rightBtn}>×</button>

        <button onClick={() => append('(')} className={leftBtn}>(</button>
        <button onClick={() => append('4')} className={midBtn}>4</button>
        <button onClick={() => append('5')} className={midBtn}>5</button>
        <button onClick={() => append('6')} className={midBtn}>6</button>
        <button onClick={() => append('-')} className={rightBtn}>-</button>

        <button onClick={() => append(')')} className={leftBtn}>)</button>
        <button onClick={() => append('1')} className={midBtn}>1</button>
        <button onClick={() => append('2')} className={midBtn}>2</button>
        <button onClick={() => append('3')} className={midBtn}>3</button>
        <button onClick={() => append('+')} className={rightBtn}>+</button>

        <button onClick={backspace} className={leftBtn}>⌫</button>
        <button onClick={() => append('0')} className={`${midBtn} col-span-2`}>0</button>
        <button onClick={() => append('.')} className={midBtn}>.</button>
        <button onClick={calculate} className={`${rightBtn} font-extrabold`}>=</button>
      </div>
    </div>
  );
};
