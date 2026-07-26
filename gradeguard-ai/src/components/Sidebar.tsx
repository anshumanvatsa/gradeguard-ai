import React from 'react';
import { NavigationTab, TelemetryState } from '../types';

interface SidebarProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  telemetry: TelemetryState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  telemetry,
  mobileOpen,
  onCloseMobile
}) => {
  const navItems: { id: NavigationTab; label: string; icon: string; badge?: string }[] = [
    { id: 'live_monitor', label: 'LIVE MONITOR', icon: 'analytics' },
    { id: 'risk_analysis', label: 'RISK ANALYSIS', icon: 'security' },
    { id: 'simulations', label: 'SIMULATIONS', icon: 'timeline' },
    { id: 'ai_insights', label: 'AI INSIGHTS', icon: 'psychology' },
    { id: 'causal_map', label: 'CAUSAL MAP', icon: 'hub' },
    { id: 'digital_twin', label: 'DIGITAL TWIN', icon: 'precision_manufacturing' },
    { id: 'archive', label: 'ARCHIVE & LOGS', icon: 'history' },
  ];

  const content = (
    <div className="flex flex-col h-full py-4">
      <div className="px-6 mb-4">
        <span className="font-mono-data text-xs uppercase tracking-widest text-[#adc6ff] font-semibold">
          System Control
        </span>
        <p className="text-[11px] text-[#8f9096] font-mono-data mt-0.5">
          Console v4.2 | Latency: {telemetry.latencyMs}ms
        </p>
      </div>

      <div className="flex flex-col flex-1 gap-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`flex items-center gap-3 px-6 py-3 transition-all duration-200 text-left font-mono-data text-xs ${
                isActive
                  ? 'text-[#4edea3] bg-[#001008]/50 border-r-2 border-[#4edea3] font-semibold shadow-[0_0_15px_rgba(78,222,163,0.15)]'
                  : 'text-[#8f9096] hover:text-[#d4e4fa] hover:bg-[#2c3a4c]/30'
              }`}
            >
              <span className="material-symbols-outlined text-lg">{item.icon}</span>
              <span className="tracking-wider">{item.label}</span>
              {isActive && (
                <div className="ml-auto w-2 h-2 rounded-full bg-[#4edea3] animate-pulse glow-green" />
              )}
            </button>
          );
        })}
      </div>

      {/* ML Model Stats Card */}
      <div className="p-4 mt-auto border-t border-white/5">
        <div className="glass-panel p-3 rounded-lg border-white/10 bg-[#060d1a]/80 space-y-2">
          {/* Model identity */}
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#f59e0b] text-base">psychology</span>
            <div>
              <p className="font-mono-data text-[9px] text-[#8f9096] uppercase tracking-wider">Active Model</p>
              <p className="font-mono-data text-[10px] text-[#f59e0b] font-bold">Bi-LSTM + Attention</p>
            </div>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/5">
            <div>
              <p className="font-mono-data text-[9px] text-[#8f9096]">F1 SCORE</p>
              <p className="font-mono-data text-xs font-bold text-[#4edea3]">91.75%</p>
            </div>
            <div>
              <p className="font-mono-data text-[9px] text-[#8f9096]">ROC-AUC</p>
              <p className="font-mono-data text-xs font-bold text-[#4edea3]">97.28%</p>
            </div>
            <div>
              <p className="font-mono-data text-[9px] text-[#8f9096]">TRAINED ON</p>
              <p className="font-mono-data text-xs font-bold text-[#bfc6d9]">500 events</p>
            </div>
            <div>
              <p className="font-mono-data text-[9px] text-[#8f9096]">LATENCY</p>
              <p className="font-mono-data text-xs font-bold text-[#bfc6d9]">{telemetry.latencyMs}ms</p>
            </div>
          </div>

          {/* Live indicator */}
          <div className="flex items-center gap-2 pt-1 border-t border-white/5">
            <span className={`w-1.5 h-1.5 rounded-full ${telemetry.simulationActive ? 'bg-[#4edea3] animate-pulse' : 'bg-[#8f9096]'}`} />
            <span className="font-mono-data text-[9px] text-[#8f9096]">
              {telemetry.simulationActive ? 'INFERENCE ACTIVE' : `READY · ${telemetry.frequencyHz}HZ`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-16 h-[calc(100vh-64px)] z-40 w-64 bg-[#122131]/90 backdrop-blur-xl border-r border-white/10 hidden md:block">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-64 h-full bg-[#0d1c2d] border-r border-white/10 shadow-2xl"
          >
            {content}
          </div>
        </div>
      )}
    </>
  );
};
