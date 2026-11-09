import React, { useState, useEffect } from 'react';

interface PomodoroTimerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState<'pomodoro' | 'sprint' | 'full_exam'>('pomodoro');
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isRunning) {
      setIsRunning(false);
      // Play web audio chime
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.8);
      } catch {}
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft]);

  if (!isOpen) return null;

  const setTimerPreset = (preset: 'pomodoro' | 'sprint' | 'full_exam') => {
    setMode(preset);
    setIsRunning(false);
    if (preset === 'pomodoro') setTimeLeft(25 * 60);
    else if (preset === 'sprint') setTimeLeft(60 * 60);
    else if (preset === 'full_exam') setTimeLeft(180 * 60);
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed top-20 left-6 z-50 w-72 bg-[#1A0E20]/95 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-4 select-none animate-popover">
      {/* Head */}
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/10 text-xs font-bold text-white">
        <div className="flex items-center gap-1.5 text-rose-500">
          <span className="material-symbols-rounded text-base">timer</span>
          <span>Pixel Focus Timer</span>
        </div>
        <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-white">
          ✕
        </button>
      </div>

      {/* Mode Switches */}
      <div className="flex bg-[#221027] p-1 rounded-xl border border-white/10 text-[10px] font-bold text-gray-300 mb-4">
        <button
          onClick={() => setTimerPreset('pomodoro')}
          className={`flex-1 py-1 rounded-lg transition ${mode === 'pomodoro' ? 'bg-rose-500 text-white shadow' : 'hover:text-white'}`}
        >
          25m Focus
        </button>
        <button
          onClick={() => setTimerPreset('sprint')}
          className={`flex-1 py-1 rounded-lg transition ${mode === 'sprint' ? 'bg-rose-500 text-white shadow' : 'hover:text-white'}`}
        >
          60m Sprint
        </button>
        <button
          onClick={() => setTimerPreset('full_exam')}
          className={`flex-1 py-1 rounded-lg transition ${mode === 'full_exam' ? 'bg-rose-500 text-white shadow' : 'hover:text-white'}`}
        >
          NTA 3h
        </button>
      </div>

      {/* Big Countdown Display */}
      <div className="text-center py-4 bg-[#120817] rounded-2xl border border-white/10 mb-4">
        <span className="text-4xl font-extrabold font-mono text-white tracking-widest">
          {formatTime(timeLeft)}
        </span>
        <div className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold mt-1">
          {isRunning ? 'Session Active' : 'Paused / Ready'}
        </div>
      </div>

      {/* Buttons: Start/Pause, Reset */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className={`flex-1 py-2.5 rounded-xl font-bold text-xs text-white shadow-lg transition active:scale-95 ${
            isRunning ? 'bg-amber-500 hover:bg-amber-600' : 'bg-rose-500 hover:bg-rose-600'
          }`}
        >
          {isRunning ? 'Pause' : 'Start Focus'}
        </button>
        <button
          onClick={() => setTimerPreset(mode)}
          className="p-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white transition"
          title="Reset Timer"
        >
          <span className="material-symbols-rounded text-base">restart_alt</span>
        </button>
      </div>
    </div>
  );
};
