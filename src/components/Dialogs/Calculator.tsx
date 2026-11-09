import React, { useState } from 'react';

interface CalculatorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Calculator: React.FC<CalculatorProps> = ({ isOpen, onClose }) => {
  const [display, setDisplay] = useState('0');
  const [isRad, setIsRad] = useState(true);

  if (!isOpen) return null;

  const append = (char: string) => {
    setDisplay((prev) => (prev === '0' || prev === 'Error' ? char : prev + char));
  };

  const clear = () => setDisplay('0');

  const backspace = () => {
    setDisplay((prev) => {
      if (prev.length <= 1 || prev === 'Error') return '0';
      return prev.slice(0, -1);
    });
  };

  const calculate = () => {
    try {
      // Safe math expression evaluation
      let expr = display
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/π/g, 'Math.PI');

      // Functions replacement
      const evaluated = Function(`"use strict"; return (${expr})`)();
      setDisplay(Number.isFinite(evaluated) ? evaluated.toString() : 'Error');
    } catch {
      setDisplay('Error');
    }
  };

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

  return (
    <div className="fixed top-20 right-6 z-50 w-72 bg-[#1A0E20]/95 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-4 select-none animate-popover">
      {/* Head */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs font-bold text-white">
        <div className="flex items-center gap-1.5 text-purple-400">
          <span className="material-symbols-rounded text-base">calculate</span>
          <span>Scientific Calculator</span>
        </div>
        <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-white">
          ✕
        </button>
      </div>

      {/* Display */}
      <div className="w-full bg-[#120817] p-2.5 rounded-xl border border-white/10 text-right text-lg font-mono font-bold text-white overflow-x-auto mb-3">
        {display}
      </div>

      {/* Keypad Grid */}
      <div className="grid grid-cols-5 gap-1.5 text-xs font-bold text-white">
        <button
          onClick={() => setIsRad(!isRad)}
          className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635] text-[10px] text-[#FFA6FF]"
        >
          {isRad ? 'Rad' : 'Deg'}
        </button>
        <button onClick={() => applyFunc('sin')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">sin</button>
        <button onClick={() => applyFunc('cos')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">cos</button>
        <button onClick={() => applyFunc('tan')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">tan</button>
        <button onClick={clear} className="p-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white">C</button>

        <button onClick={() => applyFunc('sq')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">x²</button>
        <button onClick={() => applyFunc('cb')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">x³</button>
        <button onClick={() => applyFunc('sqrt')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">√</button>
        <button onClick={() => applyFunc('log')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">log</button>
        <button onClick={() => append('÷')} className="p-2 rounded-lg bg-[#F500FF]/20 hover:bg-[#F500FF]/30 text-[#FFA6FF]">÷</button>

        <button onClick={() => append('π')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">π</button>
        <button onClick={() => append('7')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">7</button>
        <button onClick={() => append('8')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">8</button>
        <button onClick={() => append('9')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">9</button>
        <button onClick={() => append('×')} className="p-2 rounded-lg bg-[#F500FF]/20 hover:bg-[#F500FF]/30 text-[#FFA6FF]">×</button>

        <button onClick={() => append('(')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">(</button>
        <button onClick={() => append('4')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">4</button>
        <button onClick={() => append('5')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">5</button>
        <button onClick={() => append('6')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">6</button>
        <button onClick={() => append('-')} className="p-2 rounded-lg bg-[#F500FF]/20 hover:bg-[#F500FF]/30 text-[#FFA6FF]">-</button>

        <button onClick={() => append(')')} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">)</button>
        <button onClick={() => append('1')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">1</button>
        <button onClick={() => append('2')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">2</button>
        <button onClick={() => append('3')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">3</button>
        <button onClick={() => append('+')} className="p-2 rounded-lg bg-[#F500FF]/20 hover:bg-[#F500FF]/30 text-[#FFA6FF]">+</button>

        <button onClick={backspace} className="p-2 rounded-lg bg-[#221027] hover:bg-[#2e1635]">⌫</button>
        <button onClick={() => append('0')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15 col-span-2">0</button>
        <button onClick={() => append('.')} className="p-2 rounded-lg bg-white/10 hover:bg-white/15">.</button>
        <button onClick={calculate} className="p-2 rounded-lg bg-[#00cec9] hover:bg-[#00cec9]/90 text-black font-extrabold">=</button>
      </div>
    </div>
  );
};
