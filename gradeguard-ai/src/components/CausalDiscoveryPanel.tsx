import React, { useState } from 'react';
import { CausalNode } from '../types';

interface CausalDiscoveryPanelProps {
  causalNodes: CausalNode[];
  onOpenFullMap: () => void;
}

export const CausalDiscoveryPanel: React.FC<CausalDiscoveryPanelProps> = ({
  causalNodes,
  onOpenFullMap
}) => {
  const [filter, setFilter] = useState<'ALL' | 'NEW' | 'KNOWN'>('ALL');

  const filteredNodes = causalNodes.filter((node) => {
    if (filter === 'NEW')   return node.status === 'NEW';
    if (filter === 'KNOWN') return node.status === 'KNOWN';
    return true;
  });

  const newNodes   = causalNodes.filter(n => n.status === 'NEW');
  const knownNodes = causalNodes.filter(n => n.status === 'KNOWN');

  // Dynamic insight from real data — pick the strongest NEW discovery
  const topNew = [...newNodes].sort((a, b) => b.strength - a.strength)[0];
  const insightText = topNew
    ? `NEW DISCOVERY: ${topNew.source} causally drives ${topNew.target} (strength ${topNew.strength.toFixed(2)}). This ${topNew.type === 'amber' ? 'undocumented' : 'causal'} lag relationship was not present in the baseline recipe documentation.`
    : knownNodes.length > 0
      ? `${knownNodes.length} known causal relationships confirmed. System operating within documented process model. No new discoveries in current grade transition.`
      : 'Granger causality analysis running. Collecting process variable data...';

  const hasNew = newNodes.length > 0;

  return (
    <div className="glass-panel rounded-xl p-4 space-y-4 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`material-symbols-outlined ${hasNew ? 'text-[#f59e0b]' : 'text-[#8f9096]'}`}>account_tree</span>
          <h2 className="font-mono-data text-xs uppercase tracking-widest text-[#d4e4fa] font-bold">
            Causal Discovery
          </h2>
          {/* Pulse badge when NEW discoveries exist */}
          {hasNew && (
            <div className="flex items-center gap-1 bg-[#f59e0b]/15 border border-[#f59e0b]/30 px-1.5 py-0.5 rounded">
              <div className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] animate-pulse" />
              <span className="font-mono-data text-[9px] text-[#f59e0b] font-bold">{newNodes.length} NEW</span>
            </div>
          )}
        </div>
        <div className="flex gap-1 bg-[#010f1f] p-1 rounded border border-white/5">
          {(['ALL', 'NEW', 'KNOWN'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setFilter(mode)}
              className={`font-mono-data text-[9px] px-2 py-0.5 rounded transition-colors ${
                filter === mode
                  ? 'bg-[#0566d9] text-white font-bold'
                  : 'text-[#8f9096] hover:text-[#d4e4fa]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Insight Callout */}
      <div className={`border p-3.5 rounded-lg flex gap-3 items-start ${
        hasNew
          ? 'bg-[#f59e0b]/10 border-[#f59e0b]/30'
          : 'bg-white/5 border-white/10'
      }`}>
        <span className={`material-symbols-outlined mt-0.5 ${hasNew ? 'text-[#f59e0b]' : 'text-[#8f9096]'}`}>
          {hasNew ? 'lightbulb' : 'info'}
        </span>
        <div>
          <p className={`font-mono-data text-[10px] uppercase font-bold tracking-wider ${hasNew ? 'text-[#f59e0b]' : 'text-[#8f9096]'}`}>
            {hasNew ? 'GRANGER DISCOVERY' : 'CAUSAL STATUS'}
          </p>
          <p className={`font-sans text-xs leading-relaxed mt-1 ${hasNew ? 'text-[#f59e0b]/90' : 'text-[#8f9096]'}`}>
            {insightText}
          </p>
        </div>
      </div>

      {/* Relationship List */}
      <div className="flex-1 overflow-hidden flex flex-col min-h-[160px]">
        <span className="font-mono-data text-[10px] text-[#8f9096] uppercase block mb-2 tracking-wider">
          Relationship Map
        </span>
        <div className="space-y-2 overflow-y-auto pr-1 flex-1">
          {filteredNodes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 text-[#8f9096] text-xs gap-1">
              <span className="material-symbols-outlined text-lg opacity-40">hub</span>
              <span>No {filter !== 'ALL' ? filter.toLowerCase() + ' ' : ''}relationships yet</span>
            </div>
          ) : (
            // Sort: NEW first
            [...filteredNodes].sort((a, b) => (a.status === 'NEW' ? -1 : 1)).map((node) => (
              <div
                key={node.id}
                className={`bg-white/5 p-2.5 rounded border-l-4 flex items-center justify-between transition-all hover:bg-white/10 ${
                  node.status === 'NEW' ? 'border-[#f59e0b] bg-[#f59e0b]/5' : 'border-[#45474c]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {node.status === 'NEW' ? (
                    <span className="font-mono-data text-[9px] bg-[#f59e0b]/20 text-[#f59e0b] border border-[#f59e0b]/40 px-1.5 py-0.5 rounded font-bold">
                      ★ NEW
                    </span>
                  ) : (
                    <span className="font-mono-data text-[9px] border border-[#45474c] text-[#8f9096] px-1.5 py-0.5 rounded">
                      KNOWN
                    </span>
                  )}
                  <span className="font-mono-data text-xs text-[#bfc6d9] font-medium">
                    {node.source} → {node.target}
                  </span>
                </div>
                {/* Strength bar */}
                <div className="flex items-center gap-2">
                  <div className="w-12 h-1 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${node.status === 'NEW' ? 'bg-[#f59e0b]' : 'bg-[#4edea3]/60'}`}
                      style={{ width: `${Math.round(node.strength * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono-data text-[10px] text-[#8f9096] w-8 text-right">
                    {node.strength.toFixed(2)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer — real counts */}
      <div className="pt-3 border-t border-white/5 flex justify-between items-center">
        <div className="flex gap-4">
          <div className="flex flex-col">
            <span className="font-mono-data text-[9px] text-[#8f9096]">TOTAL NODES</span>
            <span className="font-mono-data text-xs font-bold text-[#bfc6d9]">{causalNodes.length}</span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono-data text-[9px] text-[#8f9096]">NEW LINKS</span>
            <span className={`font-mono-data text-xs font-bold ${hasNew ? 'text-[#f59e0b]' : 'text-[#8f9096]'}`}>
              {newNodes.length}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-mono-data text-[9px] text-[#8f9096]">CONFIRMED</span>
            <span className="font-mono-data text-xs font-bold text-[#4edea3]">{knownNodes.length}</span>
          </div>
        </div>
        <button
          onClick={onOpenFullMap}
          className="text-[#adc6ff] hover:text-white font-mono-data text-xs flex items-center gap-1 transition-colors hover:underline"
        >
          VIEW FULL MAP
          <span className="material-symbols-outlined text-sm">open_in_new</span>
        </button>
      </div>
    </div>
  );
};
