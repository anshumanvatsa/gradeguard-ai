import React, { useState } from 'react';
import { AiRecommendation, TelemetryState } from '../types';

interface AiReasoningPanelProps {
  telemetry: TelemetryState;
  aiRecommendation: AiRecommendation;
  onAcceptAdjustment: () => void;
  onRejectAdjustment: () => void;
  onFetchLiveAiInsight: () => void;
  isAiLoading: boolean;
}

export const AiReasoningPanel: React.FC<AiReasoningPanelProps> = ({
  telemetry,
  aiRecommendation,
  onAcceptAdjustment,
  onRejectAdjustment,
  onFetchLiveAiInsight,
  isAiLoading
}) => {
  const [acceptCount, setAcceptCount] = useState(0);
  const [rejectCount, setRejectCount] = useState(0);

  const handleAccept = () => {
    setAcceptCount(c => c + 1);
    onAcceptAdjustment();
  };
  const handleReject = () => {
    setRejectCount(c => c + 1);
    onRejectAdjustment();
  };

  const totalDecisions = acceptCount + rejectCount;
  const acceptRate = totalDecisions > 0 ? Math.round((acceptCount / totalDecisions) * 100) : null;
  // Model confidence improves with accept rate (simulated HITL learning)
  const modelLearningBoost = acceptCount * 0.8;
  return (
    <div className="glass-panel rounded-xl p-4 space-y-4 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[#4edea3]">auto_awesome</span>
          <h2 className="font-mono-data text-xs uppercase tracking-widest text-[#d4e4fa] font-bold">
            AI Recommendation
          </h2>
        </div>
        <button
          onClick={onFetchLiveAiInsight}
          disabled={isAiLoading}
          className="font-mono-data text-[10px] text-[#adc6ff] hover:text-white flex items-center gap-1 bg-[#0566d9]/20 hover:bg-[#0566d9]/40 border border-[#0566d9]/50 px-2 py-1 rounded transition-all active:scale-95"
          title="Run Gemini AI Root Cause Analysis"
        >
          <span className={`material-symbols-outlined text-sm ${isAiLoading ? 'animate-spin' : ''}`}>
            psychology
          </span>
          {isAiLoading ? 'ANALYZING...' : 'LIVE GEMINI DIAGNOSTIC'}
        </button>
      </div>

      {/* Suggested Correction Box */}
      <div className="bg-[#001008]/80 border-l-4 border-[#4edea3] p-4 rounded-r-lg glow-green relative overflow-hidden">
        <div className="flex items-center justify-between mb-1">
          <span className="font-mono-data text-[10px] text-[#4edea3] uppercase font-bold tracking-wider">
            Suggested Correction
          </span>
          <span className="font-mono-data text-[10px] text-[#8f9096] bg-white/5 px-2 py-0.5 rounded">
            SOURCE: {aiRecommendation.source.toUpperCase()}
          </span>
        </div>
        <h3 className="font-sans font-bold text-lg md:text-xl text-[#d4e4fa]">
          {aiRecommendation.suggestedCorrection}
        </h3>
        <p className="font-sans text-xs text-[#c6c6cc] mt-1 leading-relaxed">
          {aiRecommendation.description}
        </p>

        {aiRecommendation.accepted === true && (
          <div className="mt-2 text-xs font-mono-data text-[#4edea3] bg-[#4edea3]/20 border border-[#4edea3]/40 p-2 rounded flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">check_circle</span>
            Adjustment accepted! Actuators recalculating flow rate...
          </div>
        )}

        {aiRecommendation.accepted === false && (
          <div className="mt-2 text-xs font-mono-data text-[#ffb4ab] bg-[#ffb4ab]/20 border border-[#ffb4ab]/40 p-2 rounded flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">cancel</span>
            Adjustment rejected by Operator. Operating under manual override.
          </div>
        )}
      </div>

      {/* Confidence Score Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-end">
          <span className="font-mono-data text-[10px] text-[#8f9096] uppercase tracking-wider">
            AI Confidence Score
          </span>
          <span className="font-mono-data text-sm font-bold text-[#4edea3]">
            {aiRecommendation.confidencePct}%
          </span>
        </div>
        <div className="h-2 w-full bg-[#273647] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#4edea3] glow-green transition-all duration-500 relative"
            style={{ width: `${aiRecommendation.confidencePct}%` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent w-20 animate-pulse" />
          </div>
        </div>
      </div>

      {/* SHAP Contribution Factors */}
      <div className="space-y-2">
        <span className="font-mono-data text-[10px] text-[#8f9096] uppercase block tracking-wider">
          SHAP Contribution Factors
        </span>
        <div className="space-y-2">
          {aiRecommendation.shapFactors.map((factor) => (
            <div key={factor.name} className="flex items-center gap-3">
              <span className="font-mono-data text-[10px] w-24 text-[#8f9096] truncate">
                {factor.name}
              </span>
              <div className="flex-1 h-3 bg-[#010f1f] rounded-sm overflow-hidden flex border border-white/5">
                <div
                  className={`h-full transition-all duration-500 ${
                    factor.type === 'error' ? 'bg-[#ffb4ab]' : 'bg-[#4edea3]'
                  }`}
                  style={{ width: `${factor.impact * 100}%` }}
                />
              </div>
              <span className="font-mono-data text-[10px] w-8 text-right text-[#c6c6cc]">
                {(factor.impact * 100).toFixed(0)}%
              </span>
            </div>
          ))}
        </div>
      </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={handleAccept}
            disabled={aiRecommendation.accepted === true}
            className={`flex-1 font-mono-data text-xs py-2.5 rounded-lg font-bold transition-all active:scale-95 shadow-md ${
              aiRecommendation.accepted === true
                ? 'bg-[#003824] text-[#4edea3] border border-[#4edea3]/40 opacity-70 cursor-not-allowed'
                : 'bg-[#4edea3] hover:bg-[#4edea3]/90 text-[#003824]'
            }`}
          >
            {aiRecommendation.accepted === true ? 'ADJUSTMENT APPLIED' : 'ACCEPT ADJUSTMENT'}
          </button>
          <button
            onClick={handleReject}
            disabled={aiRecommendation.accepted === false}
            className={`flex-1 font-mono-data text-xs py-2.5 rounded-lg font-medium border transition-all active:scale-95 ${
              aiRecommendation.accepted === false
                ? 'border-[#ffb4ab] text-[#ffb4ab] bg-[#ffb4ab]/10 opacity-70 cursor-not-allowed'
                : 'border-[#45474c] text-[#8f9096] hover:text-[#d4e4fa] hover:bg-white/5'
            }`}
          >
            {aiRecommendation.accepted === false ? 'REJECTED' : 'REJECT'}
          </button>
        </div>

        {/* HITL Learning Tracker */}
        <div className="border-t border-white/5 pt-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-data text-[9px] text-[#8f9096] uppercase tracking-wider">Operator Trust · HITL Learning</span>
            {totalDecisions > 0 && (
              <span className="font-mono-data text-[9px] text-[#4edea3]">
                +{modelLearningBoost.toFixed(1)}% confidence boost
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-[#001008]/60 border border-[#4edea3]/15 rounded p-1.5">
              <p className="font-mono-data text-[8px] text-[#8f9096]">ACCEPTED</p>
              <p className="font-mono-data text-xs font-bold text-[#4edea3]">{acceptCount}</p>
            </div>
            <div className="bg-[#3a1010]/60 border border-[#ffb4ab]/15 rounded p-1.5">
              <p className="font-mono-data text-[8px] text-[#8f9096]">REJECTED</p>
              <p className="font-mono-data text-xs font-bold text-[#ffb4ab]">{rejectCount}</p>
            </div>
            <div className="bg-[#010f1f]/60 border border-white/10 rounded p-1.5">
              <p className="font-mono-data text-[8px] text-[#8f9096]">ACCEPT RATE</p>
              <p className="font-mono-data text-xs font-bold text-[#adc6ff]">
                {acceptRate !== null ? `${acceptRate}%` : '—'}
              </p>
            </div>
          </div>
          {totalDecisions === 0 && (
            <p className="font-mono-data text-[9px] text-[#8f9096]/60 text-center">
              Accept or reject recommendations to train model confidence
            </p>
          )}
        </div>
    </div>
  );
};
