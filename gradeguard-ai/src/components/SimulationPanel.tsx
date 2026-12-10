import React, { useState, useEffect, useCallback } from 'react';
import { TelemetryState } from '../types';

const ML_API = ((import.meta as any).env?.VITE_ML_API || 'http://localhost:8000').replace(/\/$/, '');

// Plant economics constants (realistic Indian paper mill values)
const PAPER_WIDTH_M  = 8;      // standard full-width paper machine
const COST_PER_KG   = 62;      // ₹62/kg for specialty grade paper
const CO2_PER_MIN   = 273;     // kg CO₂ per off-spec minute (20 MW × 0.82 kg CO₂/kWh)

interface CFPoint { step: number; bw: number; deviation_pct: number; is_off_spec: boolean; }
interface CFResult {
  do_nothing: CFPoint[];
  recommended: { action_name: string; trajectory: CFPoint[]; estimated_stabilization_min: number; confidence: number; };
  alternative:  { action_name: string; trajectory: CFPoint[]; estimated_stabilization_min: number; confidence: number; };
  worst_case_deviation: number;
  savings_minutes: number;
}

interface SimulationPanelProps {
  telemetry: TelemetryState;
  onSelectTrajectory: (type: 'statusQuo' | 'recommended' | 'alternative') => void;
}

// Map bw values to SVG Y (flipped — lower Y = higher on screen)
function bwToY(bw: number, min: number, max: number, svgH = 190): number {
  const clamped = Math.max(min, Math.min(max, bw));
  return svgH - ((clamped - min) / (max - min)) * svgH;
}

function pointsToPolyline(pts: CFPoint[], min: number, max: number, svgW = 400, svgH = 190): string {
  if (!pts?.length) return '';
  return pts.map((p, i) => {
    const x = (i / (pts.length - 1)) * svgW;
    const y = bwToY(p.bw, min, max, svgH);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export const SimulationPanel: React.FC<SimulationPanelProps> = ({ telemetry, onSelectTrajectory }) => {
  const [activeCurve, setActiveCurve] = useState<'statusQuo' | 'recommended' | 'alternative'>('recommended');
  const [cfData, setCfData] = useState<CFResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastFetchStep, setLastFetchStep] = useState(-5);

  const fetchCF = useCallback(async () => {
    setLoading(true);
    try {
      const payload = {
        grade_from: telemetry.selectedGrade.fromGrade,
        grade_to:   telemetry.selectedGrade.toGrade,
        current_step: telemetry.transitionStep,
        basis_weight_actual:   telemetry.actualBW,
        basis_weight_setpoint: telemetry.setpointBW,
        stock_flow:    telemetry.stockFlow,
        filler_flow:   telemetry.stockFlow * 0.125,
        steam_pressure: telemetry.steamPress,
        machine_speed:  telemetry.machineSpeed,
        moisture: 5.5, ash: 12.0, caliper: 110.0,
      };
      const res = await fetch(`${ML_API}/counterfactual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data: CFResult = await res.json();
        setCfData(data);
        setLastFetchStep(telemetry.transitionStep);
      }
    } catch { /* keep last data */ }
    finally { setLoading(false); }
  }, [telemetry]);

  // Re-fetch every 5 steps when simulation is running
  useEffect(() => {
    if (!telemetry.simulationActive) return;
    if (telemetry.transitionStep - lastFetchStep < 5) return;
    fetchCF();
  }, [telemetry.transitionStep, telemetry.simulationActive]);

  // Also fetch immediately when simulation starts or on manual trigger
  useEffect(() => {
    if (telemetry.simulationActive && lastFetchStep < 0) fetchCF();
  }, [telemetry.simulationActive]);

  const handleCurveClick = (type: 'statusQuo' | 'recommended' | 'alternative') => {
    setActiveCurve(type);
    onSelectTrajectory(type);
  };

  // Derive Y range from data or telemetry
  const allBW: number[] = [
    ...(cfData?.do_nothing?.map(p => p.bw) ?? [telemetry.actualBW]),
    ...(cfData?.recommended?.trajectory?.map(p => p.bw) ?? []),
    ...(cfData?.alternative?.trajectory?.map(p => p.bw) ?? []),
    telemetry.setpointBW,
  ];
  const yMin = Math.max(0, Math.min(...allBW) - 5);
  const yMax = Math.max(...allBW) + 5;

  const doNothingPts  = cfData?.do_nothing ?? [];
  const recommendedPts = cfData?.recommended?.trajectory ?? [];
  const alternativePts = cfData?.alternative?.trajectory ?? [];

  const setpointY = bwToY(telemetry.setpointBW, yMin, yMax);

  // Summary values
  const worstDev   = cfData?.worst_case_deviation?.toFixed(1) ?? (telemetry.failureInjected ? '18.5' : '14.2');
  const recMin     = cfData?.recommended?.estimated_stabilization_min ?? 6;
  const recConf    = Math.round((cfData?.recommended?.confidence ?? 0.84) * 100);
  const savedMin   = cfData?.savings_minutes ?? 9;
  const recAction  = cfData?.recommended?.action_name?.replace(/_/g, ' ') ?? 'Reduce Stock Flow';

  return (
    <div className="glass-panel rounded-xl p-4 space-y-4 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#adc6ff]">timeline</span>
          <h2 className="font-mono-data text-xs uppercase tracking-widest text-[#d4e4fa] font-bold">
            Three-Future Simulation
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {loading && (
            <span className="font-mono-data text-[10px] text-[#8f9096] animate-pulse">COMPUTING...</span>
          )}
          <button
            onClick={fetchCF}
            disabled={loading}
            className="font-mono-data text-[10px] text-[#adc6ff] hover:text-white bg-[#0566d9]/20 hover:bg-[#0566d9]/40 border border-[#0566d9]/40 px-2 py-1 rounded transition-all"
          >
            ↻ RUN
          </button>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-3 gap-2">
        {/* Do Nothing */}
        <button
          onClick={() => handleCurveClick('statusQuo')}
          className={`p-2.5 rounded-lg border text-center transition-all cursor-pointer ${
            activeCurve === 'statusQuo'
              ? 'bg-[#ffb4ab]/20 border-[#ffb4ab] shadow-[0_0_12px_rgba(255,180,171,0.25)]'
              : 'bg-[#ffb4ab]/10 border-[#ffb4ab]/20 hover:bg-[#ffb4ab]/15'
          }`}
        >
          <p className="font-mono-data text-[10px] text-[#ffb4ab] uppercase font-semibold">Do Nothing</p>
          <p className="font-mono-data text-base font-bold text-[#ffb4ab] my-0.5">
            {worstDev}% OFF
          </p>
          <p className="font-mono-data text-[9px] text-[#ffb4ab]/70 uppercase">MAX DEVIATION</p>
        </button>

        {/* Recommended */}
        <button
          onClick={() => handleCurveClick('recommended')}
          className={`p-2.5 rounded-lg border text-center transition-all cursor-pointer relative overflow-hidden ${
            activeCurve === 'recommended'
              ? 'bg-[#4edea3]/20 border-[#4edea3] shadow-[0_0_12px_rgba(78,222,163,0.25)]'
              : 'bg-[#4edea3]/10 border-[#4edea3]/30 hover:bg-[#4edea3]/15'
          }`}
        >
          <div className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#4edea3] m-1 animate-pulse" />
          <p className="font-mono-data text-[10px] text-[#4edea3] uppercase font-semibold truncate">{recAction}</p>
          <p className="font-mono-data text-base font-bold text-[#4edea3] my-0.5">{recMin} min</p>
          <p className="font-mono-data text-[9px] text-[#4edea3]/80 uppercase">{recConf}% CONF</p>
        </button>

        {/* Time Saved */}
        <button
          onClick={() => handleCurveClick('alternative')}
          className={`p-2.5 rounded-lg border text-center transition-all cursor-pointer ${
            activeCurve === 'alternative'
              ? 'bg-[#f59e0b]/20 border-[#f59e0b] shadow-[0_0_12px_rgba(245,158,11,0.25)]'
              : 'bg-[#f59e0b]/10 border-[#f59e0b]/20 hover:bg-[#f59e0b]/15'
          }`}
        >
          <p className="font-mono-data text-[10px] text-[#f59e0b] uppercase font-semibold">Time Saved</p>
          <p className="font-mono-data text-base font-bold text-[#f59e0b] my-0.5">{savedMin} min</p>
          <p className="font-mono-data text-[9px] text-[#f59e0b]/80 uppercase">VS DO NOTHING</p>
        </button>
      </div>

      {/* SVG Trajectory Chart */}
      <div className="h-44 w-full bg-[#010f1f]/80 rounded-lg overflow-hidden relative border border-white/5">
        {!cfData && !loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-[#8f9096] text-xs gap-2">
            <span className="material-symbols-outlined text-2xl opacity-40">timeline</span>
            <span>Press ↻ RUN or start simulation</span>
          </div>
        )}
        {(cfData || loading) && (
          <svg className="w-full h-full" viewBox="0 0 400 190" preserveAspectRatio="none">
            {/* Setpoint reference */}
            <line
              x1="0" y1={setpointY} x2="400" y2={setpointY}
              stroke="#adc6ff" strokeWidth="1" strokeDasharray="6,4" opacity="0.5"
            />

            {/* Do Nothing — red dashed */}
            {doNothingPts.length > 0 && (
              <polyline
                points={pointsToPolyline(doNothingPts, yMin, yMax)}
                fill="none"
                stroke="#ffb4ab"
                strokeWidth={activeCurve === 'statusQuo' ? 3 : 1.5}
                strokeDasharray={activeCurve === 'statusQuo' ? undefined : '6,3'}
                opacity={activeCurve === 'statusQuo' ? 1 : 0.5}
                className="transition-all duration-300 cursor-pointer"
                onClick={() => handleCurveClick('statusQuo')}
              />
            )}

            {/* Recommended — green solid */}
            {recommendedPts.length > 0 && (
              <polyline
                points={pointsToPolyline(recommendedPts, yMin, yMax)}
                fill="none"
                stroke="#4edea3"
                strokeWidth={activeCurve === 'recommended' ? 3.5 : 2}
                opacity={activeCurve === 'recommended' ? 1 : 0.6}
                className="transition-all duration-300 cursor-pointer"
                onClick={() => handleCurveClick('recommended')}
              />
            )}

            {/* Alternative — amber dashed */}
            {alternativePts.length > 0 && (
              <polyline
                points={pointsToPolyline(alternativePts, yMin, yMax)}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={activeCurve === 'alternative' ? 3 : 1.5}
                strokeDasharray={activeCurve === 'alternative' ? undefined : '5,3'}
                opacity={activeCurve === 'alternative' ? 1 : 0.5}
                className="transition-all duration-300 cursor-pointer"
                onClick={() => handleCurveClick('alternative')}
              />
            )}

            {/* Fallback static curves when no data yet */}
            {!cfData && (
              <>
                <path d="M 0,95 Q 100,110 200,125 T 400,145" fill="none" stroke="#ffb4ab" strokeWidth="1.5" strokeDasharray="6,3" opacity="0.35" />
                <path d="M 0,95 Q 100,70 200,55 T 400,45" fill="none" stroke="#4edea3" strokeWidth="2" opacity="0.35" />
                <path d="M 0,95 Q 100,50 200,40 T 400,30" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5,3" opacity="0.35" />
              </>
            )}
          </svg>
        )}

        {/* Legend */}
        <div className="absolute bottom-2 left-2 flex gap-3 bg-[#051424]/90 px-2.5 py-1.5 rounded border border-white/10">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#ffb4ab]" />
            <span className="font-mono-data text-[9px] text-[#8f9096]">STATUS QUO</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#4edea3]" />
            <span className="font-mono-data text-[9px] text-[#4edea3]">OPTIMIZED</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#f59e0b]" />
            <span className="font-mono-data text-[9px] text-[#8f9096]">ALTERNATIVE</span>
          </div>
        </div>

        {/* Source tag */}
        {cfData && (
          <div className="absolute top-2 right-2 bg-[#4edea3]/10 border border-[#4edea3]/25 px-2 py-0.5 rounded text-[9px] font-mono-data text-[#4edea3]">
            LIVE ML
          </div>
        )}
      </div>
      {/* Business Impact Strip — appears once CF data loaded */}
      {cfData && (() => {
        const paperSavedM  = savedMin * telemetry.machineSpeed;
        const bwKgPerM     = (telemetry.setpointBW / 1000) * PAPER_WIDTH_M;
        const costSaved    = paperSavedM * bwKgPerM * COST_PER_KG;
        const costSavedL   = costSaved / 100000;
        const co2Saved     = savedMin * CO2_PER_MIN;
        return (
          <div className="border-t border-white/5 pt-3">
            <p className="font-mono-data text-[9px] text-[#8f9096] uppercase tracking-wider mb-2">
              Estimated Business Impact (vs Do Nothing)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#001008]/70 border border-[#4edea3]/20 p-2 rounded-lg text-center">
                <p className="font-mono-data text-[9px] text-[#8f9096] uppercase">Paper Saved</p>
                <p className="font-mono-data text-sm font-bold text-[#4edea3]">{paperSavedM.toFixed(0)}m</p>
                <p className="font-mono-data text-[8px] text-[#8f9096]">{(paperSavedM * PAPER_WIDTH_M / 1000).toFixed(1)}k m²</p>
              </div>
              <div className="bg-[#001008]/70 border border-[#4edea3]/20 p-2 rounded-lg text-center">
                <p className="font-mono-data text-[9px] text-[#8f9096] uppercase">Cost Avoided</p>
                <p className="font-mono-data text-sm font-bold text-[#4edea3]">₹{costSavedL.toFixed(2)}L</p>
                <p className="font-mono-data text-[8px] text-[#8f9096]">per transition</p>
              </div>
              <div className="bg-[#001008]/70 border border-[#4edea3]/20 p-2 rounded-lg text-center">
                <p className="font-mono-data text-[9px] text-[#8f9096] uppercase">CO₂ Avoided</p>
                <p className="font-mono-data text-sm font-bold text-[#4edea3]">{co2Saved.toFixed(0)}kg</p>
                <p className="font-mono-data text-[8px] text-[#8f9096]">{(co2Saved / 1000).toFixed(2)} tonnes</p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
