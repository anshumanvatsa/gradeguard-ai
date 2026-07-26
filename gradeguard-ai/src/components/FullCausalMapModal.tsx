import React, { useEffect, useRef } from 'react';
import { CausalNode } from '../types';

interface FullCausalMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  causalNodes: CausalNode[];
}

// Fixed positions for known process variables — arranged in a sensible process flow
const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  STOCK_FLOW:            { x: 80,  y: 130 },
  FILLER_FLOW:           { x: 80,  y: 230 },
  STEAM_PRESSURE:        { x: 80,  y: 330 },
  MACHINE_SPEED:         { x: 80,  y: 430 },
  MOISTURE:              { x: 280, y: 180 },
  ASH:                   { x: 280, y: 330 },
  CALIPER:               { x: 280, y: 430 },
  BASIS_WEIGHT_ACTUAL:   { x: 520, y: 270 },
  DEVIATION_PCT:         { x: 700, y: 180 },
  OFF_SPEC_PROBABILITY:  { x: 700, y: 360 },
};

const FALLBACK_POSITIONS = [
  { x: 120, y: 100 }, { x: 120, y: 220 }, { x: 120, y: 340 },
  { x: 320, y: 160 }, { x: 320, y: 280 }, { x: 320, y: 400 },
  { x: 520, y: 230 }, { x: 680, y: 150 }, { x: 680, y: 350 },
];

function getPos(label: string, idx: number) {
  const key = label.toUpperCase().replace(/\s+/g, '_');
  return NODE_POSITIONS[key] ?? FALLBACK_POSITIONS[idx % FALLBACK_POSITIONS.length];
}

function nodeRadius(strength: number) {
  return Math.max(24, Math.min(38, 24 + strength * 16));
}

// Arrowhead marker id helper
function markerId(isNew: boolean) {
  return isNew ? 'arrow-new' : 'arrow-known';
}

export const FullCausalMapModal: React.FC<FullCausalMapModalProps> = ({ isOpen, onClose, causalNodes }) => {
  if (!isOpen) return null;

  // Collect unique node labels
  const allLabels = Array.from(new Set([
    ...causalNodes.map(n => n.source),
    ...causalNodes.map(n => n.target),
  ]));

  const labelIndex: Record<string, number> = {};
  allLabels.forEach((l, i) => { labelIndex[l] = i; });

  const newNodes   = causalNodes.filter(n => n.status === 'NEW');
  const knownNodes = causalNodes.filter(n => n.status !== 'NEW');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="glass-panel w-full max-w-5xl max-h-[90vh] rounded-2xl border border-white/10 flex flex-col bg-[#051424]/97 shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[#f59e0b] text-2xl">account_tree</span>
            <div>
              <h2 className="font-mono-data text-sm font-bold text-[#d4e4fa] uppercase tracking-wider">
                Granger Causal Network
              </h2>
              <p className="font-mono-data text-[11px] text-[#8f9096]">
                {newNodes.length} NEW discoveries · {knownNodes.length} confirmed · {allLabels.length} nodes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Legend */}
            <div className="hidden sm:flex items-center gap-4 text-[10px] font-mono-data">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-[#f59e0b]" style={{ borderTop: '2px dashed #f59e0b' }} />
                <span className="text-[#f59e0b]">NEW DISCOVERY</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-0.5 bg-[#4edea3]" />
                <span className="text-[#8f9096]">KNOWN</span>
              </div>
            </div>
            <button onClick={onClose} className="text-[#8f9096] hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* SVG Graph */}
        <div className="flex-1 overflow-auto bg-[#020c18] relative min-h-[360px]">
          <svg
            width="100%"
            viewBox="0 0 800 520"
            className="w-full"
            style={{ minHeight: 360 }}
          >
            <defs>
              {/* Arrow markers */}
              <marker id="arrow-new" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#f59e0b" />
              </marker>
              <marker id="arrow-known" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                <path d="M0,0 L0,6 L8,3 z" fill="#4edea3" opacity="0.7" />
              </marker>
              {/* Glow filter for NEW nodes */}
              <filter id="glow-amber">
                <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <filter id="glow-green">
                <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
                <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            {/* Grid lines (subtle) */}
            {[130, 260, 390, 520].map(y => (
              <line key={y} x1="0" y1={y} x2="800" y2={y} stroke="#0d1f35" strokeWidth="1" />
            ))}
            {[200, 400, 600].map(x => (
              <line key={x} x1={x} y1="0" x2={x} y2="520" stroke="#0d1f35" strokeWidth="1" />
            ))}

            {/* Edges */}
            {causalNodes.map((node, i) => {
              const srcPos = getPos(node.source, labelIndex[node.source]);
              const tgtPos = getPos(node.target, labelIndex[node.target]);
              const isNew  = node.status === 'NEW';
              const color  = isNew ? '#f59e0b' : '#4edea3';
              const sw     = isNew ? 2.5 : 1.5;

              // Offset arrow endpoints to node edges
              const dx  = tgtPos.x - srcPos.x;
              const dy  = tgtPos.y - srcPos.y;
              const len = Math.sqrt(dx * dx + dy * dy) || 1;
              const rSrc = nodeRadius(node.strength);
              const rTgt = 28;
              const x1 = srcPos.x + (dx / len) * (rSrc + 2);
              const y1 = srcPos.y + (dy / len) * (rSrc + 2);
              const x2 = tgtPos.x - (dx / len) * (rTgt + 10);
              const y2 = tgtPos.y - (dy / len) * (rTgt + 10);

              // Slight curve for aesthetics
              const mx = (x1 + x2) / 2 + dy * 0.15;
              const my = (y1 + y2) / 2 - dx * 0.15;

              return (
                <g key={`edge-${i}`} opacity={0.85}>
                  <path
                    d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={sw}
                    strokeDasharray={isNew ? undefined : '6,3'}
                    markerEnd={`url(#${markerId(isNew)})`}
                    opacity={isNew ? 0.9 : 0.55}
                  />
                  {/* Strength label on edge */}
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 - 5}
                    textAnchor="middle"
                    fill={color}
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    opacity="0.8"
                  >
                    {node.strength.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {/* Nodes */}
            {allLabels.map((label, i) => {
              const pos    = getPos(label, i);
              // Find max strength for this node as source
              const asSource = causalNodes.filter(n => n.source === label);
              const isNewSrc = asSource.some(n => n.status === 'NEW');
              const maxStr   = asSource.length > 0 ? Math.max(...asSource.map(n => n.strength)) : 0.5;
              const r        = nodeRadius(maxStr);
              const isTarget = label === 'BASIS_WEIGHT_ACTUAL' || label.includes('BW');
              const color    = isTarget ? '#4edea3' : isNewSrc ? '#f59e0b' : '#adc6ff';
              const bgColor  = isTarget ? '#001008' : '#0d1c2d';
              const filterId = isTarget ? 'glow-green' : isNewSrc ? 'glow-amber' : undefined;

              // Wrap long labels
              const shortLabel = label.length > 12
                ? label.replace('_ACTUAL', '').replace('_PROBABILITY', '_PROB').replace('_PRESSURE', '_PRESS')
                : label;
              const words = shortLabel.split('_');

              return (
                <g key={`node-${label}`} transform={`translate(${pos.x},${pos.y})`} filter={filterId ? `url(#${filterId})` : undefined}>
                  <circle
                    r={r}
                    fill={bgColor}
                    stroke={color}
                    strokeWidth={isTarget ? 3 : isNewSrc ? 2.5 : 1.5}
                  />
                  {words.length === 1 ? (
                    <text textAnchor="middle" dy="4" fill={color} fontSize="9" fontWeight="bold" fontFamily="JetBrains Mono, monospace">
                      {words[0]}
                    </text>
                  ) : (
                    words.slice(0, 3).map((word, wi) => (
                      <text
                        key={wi}
                        textAnchor="middle"
                        dy={`${(wi - (Math.min(words.length, 3) - 1) / 2) * 11 + 3}px`}
                        fill={color}
                        fontSize="8"
                        fontWeight={isTarget ? 'bold' : 'normal'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {word}
                      </text>
                    ))
                  )}
                  {/* NEW badge */}
                  {isNewSrc && (
                    <g transform={`translate(${r - 6}, ${-r + 4})`}>
                      <rect x="-10" y="-7" width="20" height="13" rx="3" fill="#f59e0b" />
                      <text textAnchor="middle" dy="4" fill="#000" fontSize="7" fontWeight="bold" fontFamily="JetBrains Mono, monospace">NEW</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Table */}
        <div className="flex-shrink-0 border-t border-white/5 max-h-52 overflow-y-auto">
          <table className="w-full text-left font-mono-data text-xs">
            <thead className="bg-[#0d1c2d] text-[#8f9096] uppercase text-[10px] sticky top-0">
              <tr>
                <th className="px-4 py-2">Cause</th>
                <th className="px-4 py-2">Effect</th>
                <th className="px-4 py-2">Strength</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 hidden sm:table-cell">Direction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {/* NEW first */}
              {[...causalNodes].sort((a, b) => (a.status === 'NEW' ? -1 : 1)).map((node, i) => (
                <tr key={i} className="hover:bg-white/5 transition-colors">
                  <td className="px-4 py-2 text-[#d4e4fa]">{node.source}</td>
                  <td className="px-4 py-2 text-[#4edea3]">{node.target}</td>
                  <td className="px-4 py-2 text-[#adc6ff] font-bold">{node.strength.toFixed(3)}</td>
                  <td className="px-4 py-2">
                    {node.status === 'NEW' ? (
                      <span className="bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/35 px-2 py-0.5 rounded text-[10px] font-bold">
                        ★ NEW
                      </span>
                    ) : (
                      <span className="text-[#8f9096] border border-white/10 px-2 py-0.5 rounded text-[10px]">
                        KNOWN
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-[#8f9096] hidden sm:table-cell capitalize">{node.type === 'amber' ? 'positive' : 'positive'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between items-center px-6 py-3 border-t border-white/10 flex-shrink-0">
          <span className="font-mono-data text-[11px] text-[#8f9096]">
            Arrows show causal direction · Edge weight = Granger F-statistic strength · Glow = NEW discovery
          </span>
          <button
            onClick={onClose}
            className="bg-[#0566d9] hover:bg-[#0566d9]/80 text-white font-mono-data text-xs px-5 py-2 rounded-lg font-bold transition-colors"
          >
            CLOSE MAP
          </button>
        </div>
      </div>
    </div>
  );
};
