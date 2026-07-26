import React from 'react';
import { TelemetryState } from '../types';

interface RiskMonitorPanelProps {
  telemetry: TelemetryState;
  onUpdateParam: (key: 'stockFlow' | 'steamPress' | 'machineSpeed', val: number) => void;
}

export const RiskMonitorPanel: React.FC<RiskMonitorPanelProps> = ({
  telemetry,
  onUpdateParam
}) => {
  const riskVal = Math.min(99, Math.max(5, telemetry.breakRiskPct));
  const isHighRisk = riskVal > 50;

  // Dash array calculations for circumference = 2 * PI * 70 = ~439.8
  const dashOffset = 440 - (440 * riskVal) / 100;

  return (
    <div className="glass-panel rounded-xl p-4 space-y-4 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`material-symbols-outlined ${isHighRisk ? 'text-[#ffb4ab]' : 'text-[#4edea3]'}`}>
            security
          </span>
          <h2 className="font-mono-data text-xs uppercase tracking-widest text-[#d4e4fa] font-bold">
            Risk Monitor
          </h2>
        </div>
        <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">
          PERCEPTION INDEX
        </span>
      </div>

      {/* Gauge and Probability status */}
      <div className="flex flex-col sm:flex-row items-center gap-6 justify-center py-2">
        <div className="relative w-36 h-36 flex-shrink-0">
          <svg className="w-full h-full transform -rotate-90">
            <circle
              className="text-[#273647]"
              cx="72"
              cy="72"
              r="60"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
            />
            <circle
              className={`transition-all duration-700 ${isHighRisk ? 'text-[#ffb4ab] glow-red' : 'text-[#4edea3] glow-green'}`}
              cx="72"
              cy="72"
              r="60"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeDasharray="377"
              strokeDashoffset={377 - (377 * riskVal) / 100}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-mono-data text-3xl font-bold ${isHighRisk ? 'text-[#ffb4ab]' : 'text-[#4edea3]'}`}>
              {Math.round(riskVal)}
            </span>
            <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">
              % BREAK RISK
            </span>
          </div>
        </div>

        <div className="text-center sm:text-left space-y-2">
          <p className={`font-mono-data text-xl font-bold tracking-tight ${isHighRisk ? 'text-[#ffb4ab]' : 'text-[#4edea3]'}`}>
            {isHighRisk ? 'CRITICAL RISK' : 'STABLE OPERATION'}
          </p>
          <p className="font-mono-data text-[11px] text-[#8f9096] uppercase tracking-wider">
            Off-spec break probability
          </p>
          <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start pt-1">
            {isHighRisk ? (
              <>
                <span className="bg-[#ffb4ab]/15 border border-[#ffb4ab]/30 text-[#ffb4ab] px-2 py-0.5 rounded font-mono-data text-[10px] font-semibold">
                  ANOMALY DETECTED
                </span>
                <span className="bg-[#ffb4ab]/15 border border-[#ffb4ab]/30 text-[#ffb4ab] px-2 py-0.5 rounded font-mono-data text-[10px] font-semibold">
                  PREDICTION: FAIL
                </span>
              </>
            ) : (
              <span className="bg-[#4edea3]/15 border border-[#4edea3]/30 text-[#4edea3] px-2 py-0.5 rounded font-mono-data text-[10px] font-semibold">
                NORMAL SPECS
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Parameter Cards with Controls */}
      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
        <div className="bg-[#010f1f]/60 p-3 rounded-lg border border-white/5 space-y-1">
          <div className="flex justify-between items-center">
            <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">Stock Flow</span>
            <span className="font-mono-data text-[10px] text-[#8f9096]">L/MIN</span>
          </div>
          <span className="font-mono-data text-lg font-bold text-[#bfc6d9] block">
            {telemetry.stockFlow.toFixed(1)}
          </span>
          <input
            type="range"
            min="900"
            max="1400"
            step="1"
            value={telemetry.stockFlow}
            onChange={(e) => onUpdateParam('stockFlow', parseFloat(e.target.value))}
            className="w-full h-1 bg-[#273647] rounded-lg appearance-none cursor-pointer accent-[#0566d9]"
          />
        </div>

        <div className="bg-[#010f1f]/60 p-3 rounded-lg border border-white/5 space-y-1">
          <div className="flex justify-between items-center">
            <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">Steam Press</span>
            <span className="font-mono-data text-[10px] text-[#8f9096]">BAR</span>
          </div>
          <span className="font-mono-data text-lg font-bold text-[#bfc6d9] block">
            {telemetry.steamPress.toFixed(1)}
          </span>
          <input
            type="range"
            min="2.0"
            max="6.0"
            step="0.1"
            value={telemetry.steamPress}
            onChange={(e) => onUpdateParam('steamPress', parseFloat(e.target.value))}
            className="w-full h-1 bg-[#273647] rounded-lg appearance-none cursor-pointer accent-[#0566d9]"
          />
        </div>

        <div className="bg-[#010f1f]/60 p-3 rounded-lg border border-white/5 space-y-1">
          <div className="flex justify-between items-center">
            <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">Mach Speed</span>
            <span className="font-mono-data text-[10px] text-[#8f9096]">M/MIN</span>
          </div>
          <span className="font-mono-data text-lg font-bold text-[#bfc6d9] block">
            {telemetry.machineSpeed.toFixed(0)}
          </span>
          <input
            type="range"
            min="600"
            max="1200"
            step="10"
            value={telemetry.machineSpeed}
            onChange={(e) => onUpdateParam('machineSpeed', parseFloat(e.target.value))}
            className="w-full h-1 bg-[#273647] rounded-lg appearance-none cursor-pointer accent-[#0566d9]"
          />
        </div>

        <div className="bg-[#010f1f]/60 p-3 rounded-lg border border-white/5 space-y-1">
          <div className="flex justify-between items-center">
            <span className="font-mono-data text-[10px] text-[#8f9096] uppercase">Step</span>
            <span className="font-mono-data text-[10px] text-[#8f9096]">TRANSITION</span>
          </div>
          <span className="font-mono-data text-lg font-bold text-[#4edea3] block">
            {telemetry.transitionStep} / {telemetry.totalSteps}
          </span>
          <div className="w-full bg-[#273647] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-[#4edea3] h-full transition-all duration-300"
              style={{ width: `${(telemetry.transitionStep / telemetry.totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
