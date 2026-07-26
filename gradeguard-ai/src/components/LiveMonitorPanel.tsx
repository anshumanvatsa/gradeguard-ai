import React from 'react';
import { TelemetryState, ChartDataPoint } from '../types';

interface LiveMonitorPanelProps {
  telemetry: TelemetryState;
  chartPoints: ChartDataPoint[];
  onAcknowledgeAlert: () => void;
}

const PHASES = ['PRE-CHANGE', 'TRANSITION', 'STABILIZING', 'STEADY STATE'];

function getPhaseIndex(step: number, total: number): number {
  const pct = step / Math.max(total, 1);
  if (pct < 0.08) return 0;
  if (pct < 0.55) return 1;
  if (pct < 0.80) return 2;
  return 3;
}

export const LiveMonitorPanel: React.FC<LiveMonitorPanelProps> = ({
  telemetry,
  chartPoints,
  onAcknowledgeAlert
}) => {
  const isOffSpec = Math.abs(telemetry.deviationPct) > 5.0 || telemetry.failureInjected;
  const phaseIdx  = telemetry.simulationActive ? getPhaseIndex(telemetry.transitionStep, telemetry.totalSteps) : -1;

  // SVG coordinate mapping
  const minVal = telemetry.setpointBW * 0.70;
  const maxVal = telemetry.setpointBW * 1.30;
  const range  = maxVal - minVal || 1;
  const toY    = (val: number) => 400 - ((val - minVal) / range) * 350 - 25;

  const pointsSvg = chartPoints.length > 1
    ? chartPoints.map((pt, i) => {
        const x = (i / (chartPoints.length - 1)) * 1000;
        return `${x.toFixed(1)},${toY(pt.actualBW).toFixed(1)}`;
      }).join(' ')
    : '';

  const setpointY = toY(telemetry.setpointBW);
  const upperY    = toY(telemetry.setpointBW * 1.05);   // +5% control limit
  const lowerY    = toY(telemetry.setpointBW * 0.95);   // -5% control limit
  // Tight 2.5% alarm band
  const alarmUpperY = toY(telemetry.setpointBW * 1.025);
  const alarmLowerY = toY(telemetry.setpointBW * 0.975);

  const lineColor = isOffSpec ? '#ffb4ab' : '#4edea3';

  return (
    <section className="glass-panel rounded-xl overflow-hidden relative">
      <div className="scanline" />

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="p-4 flex items-center justify-between border-b border-white/5 bg-white/5">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#adc6ff]">analytics</span>
          <h2 className="font-mono-data text-xs uppercase tracking-widest text-[#d4e4fa] font-bold">
            Live Basis Weight Monitor
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-data text-[10px] text-[#8f9096] px-2 py-0.5 border border-white/10 rounded">
            FREQ: {telemetry.frequencyHz}HZ
          </span>
          <span className={`font-mono-data text-[10px] px-2 py-0.5 border rounded ${
            telemetry.simulationActive
              ? 'text-[#4edea3] border-[#4edea3]/30 bg-[#4edea3]/10'
              : 'text-[#8f9096] border-white/10'
          }`}>
            {telemetry.simulationActive ? 'LIVE' : 'IDLE'}
          </span>
        </div>
      </div>

      {/* ── Phase Progress Track ────────────────────────────────────── */}
      <div className="px-4 pt-3 pb-2 flex items-center gap-0 border-b border-white/5 bg-[#010f1f]/30">
        {PHASES.map((label, i) => {
          const isActive  = phaseIdx === i;
          const isDone    = phaseIdx > i;
          const isIdle    = phaseIdx < 0;
          return (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center gap-1">
                <div className={`w-2.5 h-2.5 rounded-full border-2 transition-all duration-500 ${
                  isIdle     ? 'bg-transparent border-white/15' :
                  isActive   ? 'bg-[#4edea3] border-[#4edea3] shadow-[0_0_8px_rgba(78,222,163,0.6)]' :
                  isDone     ? 'bg-[#4edea3]/40 border-[#4edea3]/40' :
                               'bg-transparent border-white/15'
                }`} />
                <span className={`font-mono-data text-[8px] uppercase whitespace-nowrap ${
                  isActive ? 'text-[#4edea3]' : isDone ? 'text-[#4edea3]/50' : 'text-[#8f9096]/40'
                }`}>
                  {label}
                </span>
              </div>
              {i < PHASES.length - 1 && (
                <div className={`flex-1 h-px mx-1 mb-3 transition-all duration-700 ${
                  isDone ? 'bg-[#4edea3]/40' : 'bg-white/10'
                }`} />
              )}
            </React.Fragment>
          );
        })}
        <div className="ml-auto font-mono-data text-[10px] text-[#8f9096]">
          Step <span className="text-[#d4e4fa] font-bold">{telemetry.transitionStep}</span> / {telemetry.totalSteps}
        </div>
      </div>

      {/* ── KPI Row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 border-b border-white/5 bg-[#010f1f]/40">
        <div className="flex flex-col">
          <span className="font-mono-data text-[10px] text-[#8f9096] uppercase tracking-wider">Actual BW (GSM)</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`font-mono-data text-2xl md:text-3xl font-bold ${isOffSpec ? 'text-[#ffb4ab]' : 'text-[#4edea3]'}`}>
              {telemetry.actualBW.toFixed(2)}
            </span>
            {isOffSpec && (
              <span className="material-symbols-outlined text-[#ffb4ab] text-sm animate-pulse">warning</span>
            )}
          </div>
        </div>

        <div className="flex flex-col">
          <span className="font-mono-data text-[10px] text-[#8f9096] uppercase tracking-wider">Setpoint</span>
          <span className="font-mono-data text-2xl md:text-3xl font-bold text-[#adc6ff] mt-1">
            {telemetry.setpointBW.toFixed(2)}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="font-mono-data text-[10px] text-[#8f9096] uppercase tracking-wider">Deviation</span>
          <span className={`font-mono-data text-2xl md:text-3xl font-bold mt-1 ${
            Math.abs(telemetry.deviationPct) > 5 ? 'text-[#ffb4ab]' :
            Math.abs(telemetry.deviationPct) > 2.5 ? 'text-[#f59e0b]' :
            'text-[#4edea3]'
          }`}>
            {telemetry.deviationPct >= 0 ? '+' : ''}{telemetry.deviationPct.toFixed(2)}%
          </span>
        </div>

        <div className="flex flex-col">
          <span className="font-mono-data text-[10px] text-[#8f9096] uppercase tracking-wider">Active Transition</span>
          <div className="flex items-center gap-2 font-mono-data text-xs mt-2">
            <span className="bg-[#273647] px-2 py-0.5 rounded text-[#bfc6d9] font-medium">
              {telemetry.selectedGrade.fromGrade}
            </span>
            <span className="material-symbols-outlined text-sm text-[#8f9096]">arrow_forward</span>
            <span className="bg-[#001008] border border-[#4edea3]/40 text-[#4edea3] px-2 py-0.5 rounded font-medium">
              {telemetry.selectedGrade.toGrade}
            </span>
          </div>
          {/* Mini deviation bar */}
          <div className="mt-1.5 h-1 bg-white/10 rounded-full overflow-hidden w-24">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                Math.abs(telemetry.deviationPct) > 5 ? 'bg-[#ffb4ab]' :
                Math.abs(telemetry.deviationPct) > 2.5 ? 'bg-[#f59e0b]' : 'bg-[#4edea3]'
              }`}
              style={{ width: `${Math.min(100, Math.abs(telemetry.deviationPct) * 6)}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Alert Strip ─────────────────────────────────────────────── */}
      {isOffSpec && !telemetry.offSpecAcknowledged && (
        <div className="bg-[#ffb4ab]/15 border-y border-[#ffb4ab]/30 px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[#ffb4ab] animate-pulse">error</span>
            <div>
              <span className="font-mono-data text-xs text-[#ffb4ab] font-bold tracking-tight block">
                CRITICAL ALERT: OFF-SPEC DETECTED
              </span>
              <p className="font-mono-data text-[11px] text-[#c6c6cc]">
                BW deviated {telemetry.deviationPct.toFixed(2)}% from Grade {telemetry.selectedGrade.toGrade} target · LSTM risk: {telemetry.breakRiskPct}%
              </p>
            </div>
          </div>
          <button
            onClick={onAcknowledgeAlert}
            className="bg-[#ffb4ab]/20 hover:bg-[#ffb4ab]/30 text-[#ffb4ab] border border-[#ffb4ab]/50 px-3 py-1.5 rounded font-mono-data text-xs font-semibold transition-all whitespace-nowrap active:scale-95"
          >
            ACKNOWLEDGE
          </button>
        </div>
      )}

      {/* ── Chart ───────────────────────────────────────────────────── */}
      <div className="h-64 md:h-72 w-full p-4 bg-[#010f1f]/60 relative">
        <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 1000 400">
          <defs>
            <linearGradient id="liveChartGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor={lineColor} stopOpacity="0.25" />
              <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
            </linearGradient>
            {/* Clip to chart area */}
            <clipPath id="chartClip">
              <rect x="0" y="0" width="1000" height="400" />
            </clipPath>
          </defs>

          {/* Subtle grid */}
          {[100, 200, 300].map(y => (
            <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="rgba(255,255,255,0.04)" strokeDasharray="4,4" />
          ))}
          {[200, 400, 600, 800].map(x => (
            <line key={x} x1={x} y1="0" x2={x} y2="400" stroke="rgba(255,255,255,0.03)" />
          ))}

          {/* ±5% control band — filled */}
          <rect
            x="0" y={upperY} width="1000" height={lowerY - upperY}
            fill="rgba(255,180,171,0.06)"
            clipPath="url(#chartClip)"
          />

          {/* ±2.5% alarm band — tighter fill */}
          <rect
            x="0" y={alarmUpperY} width="1000" height={alarmLowerY - alarmUpperY}
            fill="rgba(78,222,163,0.05)"
            clipPath="url(#chartClip)"
          />

          {/* Control limit dashed lines */}
          <line x1="0" y1={upperY} x2="1000" y2={upperY} stroke="#ffb4ab" strokeDasharray="6,4" strokeWidth="1.5" strokeOpacity="0.5" />
          <line x1="0" y1={lowerY} x2="1000" y2={lowerY} stroke="#ffb4ab" strokeDasharray="6,4" strokeWidth="1.5" strokeOpacity="0.5" />

          {/* 2.5% alarm lines */}
          <line x1="0" y1={alarmUpperY} x2="1000" y2={alarmUpperY} stroke="#f59e0b" strokeDasharray="4,6" strokeWidth="1" strokeOpacity="0.4" />
          <line x1="0" y1={alarmLowerY} x2="1000" y2={alarmLowerY} stroke="#f59e0b" strokeDasharray="4,6" strokeWidth="1" strokeOpacity="0.4" />

          {/* Setpoint */}
          <line x1="0" y1={setpointY} x2="1000" y2={setpointY} stroke="#adc6ff" strokeDasharray="10,5" strokeWidth="2" />

          {/* Area fill */}
          {pointsSvg && (
            <path d={`M0,400 L${pointsSvg} V400 H0 Z`} fill="url(#liveChartGrad)" clipPath="url(#chartClip)" />
          )}

          {/* BW line */}
          {pointsSvg && (
            <polyline
              fill="none"
              stroke={lineColor}
              strokeWidth="3"
              strokeLinejoin="round"
              points={pointsSvg}
              style={{ filter: `drop-shadow(0 0 4px ${lineColor}60)` }}
            />
          )}

          {/* Live dot at latest point */}
          {pointsSvg && chartPoints.length > 0 && (() => {
            const last = chartPoints[chartPoints.length - 1];
            const lx = 1000;
            const ly = toY(last.actualBW);
            return (
              <g>
                <circle cx={lx} cy={ly} r="6" fill={lineColor} opacity="0.3" className="animate-ping" style={{ transformOrigin: `${lx}px ${ly}px` }} />
                <circle cx={lx} cy={ly} r="4" fill={lineColor} />
              </g>
            );
          })()}

          {/* Y-axis labels */}
          {[upperY, setpointY, lowerY].map((y, i) => {
            const val = [telemetry.setpointBW * 1.05, telemetry.setpointBW, telemetry.setpointBW * 0.95][i];
            return (
              <text key={i} x="8" y={y - 4} fill="rgba(255,255,255,0.25)" fontSize="18" fontFamily="JetBrains Mono, monospace">
                {val.toFixed(0)}
              </text>
            );
          })}
        </svg>

        {/* Legend */}
        <div className="absolute top-4 right-4 flex flex-col gap-1.5 bg-[#051424]/85 p-2.5 rounded-lg border border-white/10 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-1 ${isOffSpec ? 'bg-[#ffb4ab]' : 'bg-[#4edea3]'}`} />
            <span className="font-mono-data text-[10px] text-[#c6c6cc]">ACTUAL (GSM)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-1 border-t-2 border-dashed border-[#adc6ff]" />
            <span className="font-mono-data text-[10px] text-[#c6c6cc]">SETPOINT ({telemetry.setpointBW})</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-2 bg-[#ffb4ab]/20 border border-[#ffb4ab]/40 rounded-sm" />
            <span className="font-mono-data text-[10px] text-[#c6c6cc]">CONTROL BAND ±5%</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-2 bg-[#4edea3]/15 border border-[#4edea3]/30 rounded-sm" />
            <span className="font-mono-data text-[10px] text-[#c6c6cc]">ALARM BAND ±2.5%</span>
          </div>
        </div>
      </div>
    </section>
  );
};
