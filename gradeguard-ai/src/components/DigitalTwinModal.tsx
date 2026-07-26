import React from 'react';
import { TelemetryState } from '../types';

interface DigitalTwinModalProps {
  isOpen: boolean;
  onClose: () => void;
  telemetry: TelemetryState;
}

// Health colour helper
function healthColor(val: number, lo: number, hi: number, warningBand = 0.1) {
  if (val < lo || val > hi) return '#ffb4ab'; // off-spec
  const warnLo = lo + (hi - lo) * warningBand;
  const warnHi = hi - (hi - lo) * warningBand;
  if (val < warnLo || val > warnHi) return '#f59e0b'; // warning
  return '#4edea3'; // nominal
}

export const DigitalTwinModal: React.FC<DigitalTwinModalProps> = ({ isOpen, onClose, telemetry }) => {
  if (!isOpen) return null;

  // Derived / simulated subsystem values from real telemetry
  const steamColor     = healthColor(telemetry.steamPress, 3.5, 5.5);
  const flowColor      = healthColor(telemetry.stockFlow,  900, 1400);
  const speedColor     = healthColor(telemetry.machineSpeed, 700, 1100);
  const bwColor        = Math.abs(telemetry.deviationPct) > 5 ? '#ffb4ab' : Math.abs(telemetry.deviationPct) > 2.5 ? '#f59e0b' : '#4edea3';
  const moistureEst    = (6.5 - (telemetry.steamPress - 4.5) * 0.4).toFixed(1);
  const headboxPressure = (telemetry.stockFlow * 0.119).toFixed(0);
  const reelBW         = telemetry.actualBW.toFixed(2);

  // Section health status labels
  const label = (color: string) => color === '#4edea3' ? 'NOMINAL' : color === '#f59e0b' ? 'WARNING' : 'ALARM';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="glass-panel w-full max-w-4xl rounded-2xl border border-white/10 flex flex-col bg-[#051424]/97 shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[#4edea3] text-2xl">precision_manufacturing</span>
            <div>
              <h2 className="font-mono-data text-sm font-bold text-[#d4e4fa] uppercase tracking-wider">
                Digital Twin — Paper Machine #4
              </h2>
              <p className="font-mono-data text-[11px] text-[#8f9096]">
                Live subsystem mirror · Synced to real-time telemetry · {telemetry.selectedGrade.fromGrade} → {telemetry.selectedGrade.toGrade} transition
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#8f9096] hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* SVG Process Flow Schematic */}
        <div className="bg-[#020c18] px-4 py-6 overflow-x-auto">
          <svg viewBox="0 0 900 220" className="w-full min-w-[640px]" style={{ fontFamily: 'JetBrains Mono, monospace' }}>
            <defs>
              <filter id="glow-node">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L0,6 L6,3 z" fill="#273647" />
              </marker>
            </defs>

            {/* ── Flow arrows ────────────────────────────────────────── */}
            {[148, 268, 388, 508, 628].map(x => (
              <line key={x} x1={x} y1="110" x2={x + 32} y2="110"
                stroke="#273647" strokeWidth="3" markerEnd="url(#arrowhead)" />
            ))}

            {/* ── Stock Chest ─────────────────────────────────────────── */}
            <g transform="translate(20, 70)">
              <rect width="120" height="80" rx="6" fill="#0d1c2d" stroke={flowColor} strokeWidth="2" />
              <text x="60" y="18" textAnchor="middle" fill="#8f9096" fontSize="9">STOCK CHEST</text>
              <text x="60" y="36" textAnchor="middle" fill={flowColor} fontSize="11" fontWeight="bold">
                {telemetry.stockFlow.toFixed(0)} L/M
              </text>
              <text x="60" y="52" textAnchor="middle" fill="#8f9096" fontSize="8">STOCK FLOW</text>
              <rect x="10" y="60" width="100" height="6" rx="3" fill="#0a1520" />
              <rect x="10" y="60" width={Math.round(((telemetry.stockFlow - 900) / 500) * 100)} height="6" rx="3" fill={flowColor} />
              <text x="60" y="76" textAnchor="middle" fill={flowColor} fontSize="8">{label(flowColor)}</text>
            </g>

            {/* ── Headbox ─────────────────────────────────────────────── */}
            <g transform="translate(180, 70)">
              <rect width="80" height="80" rx="6" fill="#0d1c2d" stroke="#adc6ff" strokeWidth="1.5" />
              {/* Nozzle shape at right */}
              <polygon points="80,15 95,40 80,65" fill="#0d1c2d" stroke="#adc6ff" strokeWidth="1.5" />
              <text x="40" y="20" textAnchor="middle" fill="#8f9096" fontSize="9">HEADBOX</text>
              <text x="40" y="38" textAnchor="middle" fill="#adc6ff" fontSize="11" fontWeight="bold">
                {headboxPressure} kPa
              </text>
              <text x="40" y="52" textAnchor="middle" fill="#8f9096" fontSize="8">JET PRESSURE</text>
              <text x="40" y="68" textAnchor="middle" fill="#4edea3" fontSize="8">NOMINAL</text>
            </g>

            {/* ── Wire Section ─────────────────────────────────────────── */}
            <g transform="translate(300, 55)">
              <rect width="100" height="110" rx="6" fill="#0d1c2d" stroke="#adc6ff" strokeWidth="1.5" />
              <text x="50" y="18" textAnchor="middle" fill="#8f9096" fontSize="9">WIRE SECTION</text>
              <text x="50" y="34" textAnchor="middle" fill="#4edea3" fontSize="9" fontWeight="bold">FORMING</text>
              {/* Wire grid visual */}
              {[45, 55, 65, 75, 85, 95].map(y => (
                <line key={y} x1="8" y1={y} x2="92" y2={y} stroke="#1a3050" strokeWidth="1" />
              ))}
              {[20, 35, 50, 65, 80].map(x => (
                <line key={x} x1={x} y1="40" x2={x} y2="100" stroke="#1a3050" strokeWidth="1" />
              ))}
              <text x="50" y="108" textAnchor="middle" fill="#4edea3" fontSize="8">DRAINAGE OK</text>
            </g>

            {/* ── Press Section ────────────────────────────────────────── */}
            <g transform="translate(420, 70)">
              <rect width="80" height="80" rx="6" fill="#0d1c2d" stroke="#adc6ff" strokeWidth="1.5" />
              <text x="40" y="18" textAnchor="middle" fill="#8f9096" fontSize="9">PRESS</text>
              {/* Press roller icons */}
              <ellipse cx="40" cy="38" rx="22" ry="10" fill="#122131" stroke="#adc6ff" strokeWidth="1" />
              <ellipse cx="40" cy="54" rx="22" ry="10" fill="#122131" stroke="#adc6ff" strokeWidth="1" />
              <text x="40" y="72" textAnchor="middle" fill="#4edea3" fontSize="8">NOMINAL NIP</text>
            </g>

            {/* ── Dryer Section ────────────────────────────────────────── */}
            <g transform="translate(540, 55)">
              <rect width="100" height="110" rx="6" fill="#0d1c2d" stroke={steamColor} strokeWidth="2"
                filter={steamColor === '#4edea3' ? 'url(#glow-node)' : undefined} />
              <text x="50" y="18" textAnchor="middle" fill="#8f9096" fontSize="9">DRYERS</text>
              {/* Cylinder icons */}
              {[30, 55, 80].map((cy, i) => (
                <ellipse key={i} cx={i % 2 === 0 ? 30 : 70} cy={cy} rx="16" ry="12"
                  fill="#122131" stroke={steamColor} strokeWidth="1.5" />
              ))}
              <text x="50" y="94" textAnchor="middle" fill={steamColor} fontSize="11" fontWeight="bold">
                {telemetry.steamPress.toFixed(1)} BAR
              </text>
              <text x="50" y="106" textAnchor="middle" fill={steamColor} fontSize="8">
                {label(steamColor)}
              </text>
            </g>

            {/* ── Calender ─────────────────────────────────────────────── */}
            <g transform="translate(660, 70)">
              <rect width="80" height="80" rx="6" fill="#0d1c2d" stroke={speedColor} strokeWidth="1.5" />
              <text x="40" y="18" textAnchor="middle" fill="#8f9096" fontSize="9">CALENDER</text>
              {/* Speed indicator */}
              <text x="40" y="38" textAnchor="middle" fill={speedColor} fontSize="11" fontWeight="bold">
                {telemetry.machineSpeed}
              </text>
              <text x="40" y="52" textAnchor="middle" fill="#8f9096" fontSize="8">M/MIN</text>
              <text x="40" y="68" textAnchor="middle" fill={speedColor} fontSize="8">{label(speedColor)}</text>
            </g>

            {/* ── Reel (BW Output) ─────────────────────────────────────── */}
            <g transform="translate(760, 55)">
              <rect width="120" height="110" rx="8" fill="#060d1a" stroke={bwColor} strokeWidth="2.5"
                filter="url(#glow-node)" />
              <text x="60" y="20" textAnchor="middle" fill="#8f9096" fontSize="9">REEL / OUTPUT</text>
              <text x="60" y="44" textAnchor="middle" fill={bwColor} fontSize="20" fontWeight="bold">
                {reelBW}
              </text>
              <text x="60" y="60" textAnchor="middle" fill={bwColor} fontSize="9">GSM BASIS WEIGHT</text>
              <text x="60" y="76" textAnchor="middle" fill="#8f9096" fontSize="8">
                SETPOINT: {telemetry.setpointBW.toFixed(1)}
              </text>
              {/* Deviation bar */}
              <rect x="10" y="83" width="100" height="6" rx="3" fill="#0a1520" />
              <rect x="50" y="83" width={Math.min(50, Math.abs(telemetry.deviationPct) * 5)} height="6" rx="3" fill={bwColor} />
              <text x="60" y="100" textAnchor="middle" fill={bwColor} fontSize="8">
                DEV: {telemetry.deviationPct >= 0 ? '+' : ''}{telemetry.deviationPct.toFixed(2)}%
              </text>
            </g>

            {/* ── Data flow label ──────────────────────────────────────── */}
            <text x="450" y="210" textAnchor="middle" fill="rgba(255,255,255,0.15)" fontSize="9">
              STOCK → HEADBOX → WIRE FORMING → PRESS → DRYERS → CALENDAR → REEL OUTPUT
            </text>

            {/* Moisture steam visual on Dryer section */}
            {[560, 575, 590, 605, 620].map((x, i) => (
              <text key={x} x={x} y={38 - i * 3} fill={steamColor} fontSize="10" opacity={0.5 + i * 0.1}>
                ~
              </text>
            ))}
            <text x="590" y="22" textAnchor="middle" fill={steamColor} fontSize="8" opacity="0.7">
              MOISTURE: {moistureEst}%
            </text>
          </svg>
        </div>

        {/* Live KPI Strip below schematic */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 px-6 py-4 border-t border-white/5 bg-[#0a1520]/50">
          {[
            { label: 'Stock Flow',     val: `${telemetry.stockFlow.toFixed(0)} L/M`, color: flowColor },
            { label: 'Steam Press',    val: `${telemetry.steamPress.toFixed(1)} BAR`, color: steamColor },
            { label: 'Machine Speed',  val: `${telemetry.machineSpeed} M/M`, color: speedColor },
            { label: 'Basis Weight',   val: `${reelBW} GSM`, color: bwColor },
            { label: 'Deviation',      val: `${telemetry.deviationPct.toFixed(2)}%`, color: bwColor },
            { label: 'LSTM Risk',      val: `${telemetry.breakRiskPct}%`, color: telemetry.breakRiskPct > 50 ? '#ffb4ab' : '#4edea3' },
          ].map(({ label, val, color }) => (
            <div key={label} className="bg-[#010f1f]/80 rounded-lg p-2 border border-white/5">
              <p className="font-mono-data text-[9px] text-[#8f9096] uppercase">{label}</p>
              <p className="font-mono-data text-xs font-bold mt-0.5" style={{ color }}>{val}</p>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center px-6 py-3 border-t border-white/10">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${telemetry.simulationActive ? 'bg-[#4edea3] animate-pulse' : 'bg-[#8f9096]'}`} />
            <span className="font-mono-data text-[11px] text-[#8f9096]">
              {telemetry.simulationActive ? 'LIVE SYNC · Digital twin updating from WebSocket' : `LAST SYNC · Step ${telemetry.transitionStep} · Calibration: ${telemetry.lastCalibration}`}
            </span>
          </div>
          <button
            onClick={onClose}
            className="bg-[#0566d9] hover:bg-[#0566d9]/80 text-white font-mono-data text-xs px-5 py-2 rounded-lg font-bold transition-colors"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
