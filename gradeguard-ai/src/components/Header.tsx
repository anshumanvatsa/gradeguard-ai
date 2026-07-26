import React from 'react';
import { GradePreset, TelemetryState } from '../types';
import { GRADE_PRESETS } from '../data/presets';

interface HeaderProps {
  telemetry: TelemetryState;
  onGradeChange: (preset: GradePreset) => void;
  onToggleFailure: () => void;
  onRunSimulation: () => void;
  onToggleMobileSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  telemetry,
  onGradeChange,
  onToggleFailure,
  onRunSimulation,
  onToggleMobileSidebar
}) => {
  const logoUrl = "https://lh3.googleusercontent.com/aida/AP1WRLuzXoOshuuwy06Fl75TYkunB5O17E4t3Qtt9MnVxwyoPvkV0GiwkZKnDBW9mWjs1h6e4JMgQzMPA079SxKtAr0fzCih71ePtDO0rV4-8ehEtjYaskr6uvOZJHUuhN5n8YVj9Lwzl05Snz6Qc9_JTICMY1qY-sWAPXsx8ek3vXU8OfheqXkntAyUGGlsLewMtW1lXByo-D_kx3VSkyJTqWbO4LPzkwGbPWNke4SxcVEGFx_R7YWZXIO5hQ";

  return (
    <header className="fixed top-0 left-0 w-full z-50 flex items-center justify-between px-4 md:px-6 h-16 glass-panel border-b border-white/10 shadow-sm">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileSidebar}
          className="md:hidden text-[#bfc6d9] hover:text-white transition-colors p-1 rounded"
          title="Toggle Menu"
        >
          <span className="material-symbols-outlined">menu</span>
        </button>

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg border border-[#4edea3]/40 bg-gradient-to-br from-[#0566d9] to-[#4edea3] flex items-center justify-center shadow-[0_0_12px_rgba(78,222,163,0.4)] flex-shrink-0">
            <span className="font-sans font-black text-white text-xs tracking-tight leading-none">GG</span>
          </div>
          <div>
            <h1 className="font-sans font-bold text-lg md:text-xl text-[#bfc6d9] tracking-tight leading-none">
              GradeGuard AI
            </h1>
            <p className="font-mono-data text-[10px] uppercase tracking-widest text-[#8f9096]">
              Grade Change Intelligence
            </p>
          </div>
        </div>

        {/* Desktop Grade Selector */}
        <div className="hidden md:flex items-center ml-6 bg-[#010f1f]/80 px-3 py-1.5 rounded-lg border border-white/10">
          <span className="font-mono-data text-xs text-[#8f9096] mr-2">GRADE SELECT:</span>
          <select
            value={telemetry.selectedGrade.id}
            onChange={(e) => {
              const selected = GRADE_PRESETS.find(p => p.id === e.target.value);
              if (selected) onGradeChange(selected);
            }}
            className="bg-transparent border-none text-[#adc6ff] font-mono-data text-xs focus:ring-0 cursor-pointer p-0 pr-6"
          >
            {GRADE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id} className="bg-[#051424] text-[#d4e4fa]">
                {preset.fromGrade} → {preset.toGrade}
              </option>
            ))}
          </select>
        </div>

        {/* ML Model Accuracy Badge */}
        <div className="hidden lg:flex items-center gap-2 ml-4 bg-[#f59e0b]/8 border border-[#f59e0b]/25 px-3 py-1.5 rounded-lg">
          <span className="material-symbols-outlined text-[#f59e0b] text-sm">psychology</span>
          <div className="flex flex-col">
            <span className="font-mono-data text-[9px] text-[#f59e0b]/70 uppercase leading-none">Bi-LSTM + Attention</span>
            <span className="font-mono-data text-[10px] text-[#f59e0b] font-bold leading-none mt-0.5">
              F1: 91.75% &nbsp;·&nbsp; AUC: 97.28%
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        {/* Failure Injection Toggle */}
        <label className="flex items-center gap-2 cursor-pointer group bg-[#ffb4ab]/10 border border-[#ffb4ab]/30 px-2.5 py-1.5 rounded-lg hover:bg-[#ffb4ab]/20 transition-all">
          <input
            type="checkbox"
            checked={telemetry.failureInjected}
            onChange={onToggleFailure}
            className="w-4 h-4 rounded border-[#ffb4ab] text-red-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
          />
          <span className="font-mono-data text-xs text-[#ffb4ab] uppercase tracking-wider font-semibold select-none">
            {telemetry.failureInjected ? "Failure Injected" : "Inject Failure"}
          </span>
        </label>

        {/* Start / Stop Simulation Button */}
        <button
          onClick={onRunSimulation}
          className={`font-mono-data text-xs font-medium px-4 py-2 rounded-lg flex items-center gap-2 transition-all duration-200 active:scale-95 ${
            telemetry.simulationActive
              ? "bg-[#ff3d71] hover:bg-[#cc2255] text-white shadow-[0_0_16px_rgba(255,61,113,0.4)]"
              : "bg-[#0566d9] hover:bg-[#0566d9]/80 text-white shadow-[0_0_16px_rgba(5,102,217,0.4)]"
          }`}
        >
          <span className="material-symbols-outlined text-base">
            {telemetry.simulationActive ? 'stop' : 'play_arrow'}
          </span>
          <span className="hidden sm:inline">
            {telemetry.simulationActive ? 'STOP' : 'START SIMULATION'}
          </span>
        </button>

        {/* Online Status */}
        <div className="hidden lg:flex items-center gap-2 pl-3 border-l border-white/10">
          <div className="w-2 h-2 rounded-full bg-[#4edea3] animate-pulse glow-green"></div>
          <span className="font-mono-data text-xs text-[#4edea3]">ONLINE</span>
        </div>
      </div>
    </header>
  );
};
