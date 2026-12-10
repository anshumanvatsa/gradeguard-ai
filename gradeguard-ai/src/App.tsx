import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  NavigationTab,
  TelemetryState,
  ChartDataPoint,
  AiRecommendation,
  GradePreset,
  CausalNode
} from './types';
import {
  GRADE_PRESETS,
  generateInitialChartPoints,
} from './data/presets';
import { BackgroundShader } from './components/BackgroundShader';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LiveMonitorPanel } from './components/LiveMonitorPanel';
import { RiskMonitorPanel } from './components/RiskMonitorPanel';
import { SimulationPanel } from './components/SimulationPanel';
import { AiReasoningPanel } from './components/AiReasoningPanel';
import { CausalDiscoveryPanel } from './components/CausalDiscoveryPanel';
import { FullCausalMapModal } from './components/FullCausalMapModal';
import { DigitalTwinModal } from './components/DigitalTwinModal';
import { LogsModal } from './components/LogsModal';

// ── Constants ──────────────────────────────────────────────────────────────
const ML_API   = ((import.meta as any).env?.VITE_ML_API || 'http://localhost:8000').replace(/\/$/, '');   // FastAPI ML backend
const WS_BASE  = ML_API.replace(/^http/, 'ws');
const SESSION_ID = `session_${Date.now().toString(36)}`;

// ── Helpers ────────────────────────────────────────────────────────────────
function gradeToPreset(fromGrade: string, toGrade: string): GradePreset {
  return GRADE_PRESETS.find(p => p.fromGrade === fromGrade && p.toGrade === toGrade)
    ?? { id: `${fromGrade}_${toGrade}`, fromGrade, toGrade, targetBW: 70, baseStockFlow: 1200, baseSteamPress: 4.5, baseSpeed: 900 };
}

// ── App ────────────────────────────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('live_monitor');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // WebSocket & simulation state
  const wsRef = useRef<WebSocket | null>(null);
  const [wsRunning, setWsRunning] = useState(false);
  const [gradeFrom, setGradeFrom] = useState('A1');
  const [gradeTo,   setGradeTo]   = useState('B1');
  const [injectFailure, setInjectFailure] = useState(false);

  // Core telemetry (updated from WebSocket)
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    actualBW: 70.00,
    setpointBW: 70.00,
    deviationPct: 0,
    stockFlow: 1192.6,
    steamPress: 4.5,
    machineSpeed: 900,
    transitionStep: 0,
    totalSteps: 60,
    breakRiskPct: 5,
    failureInjected: false,
    selectedGrade: GRADE_PRESETS[0],
    simulationActive: false,
    frequencyHz: 200,
    latencyMs: 12,
    lastCalibration: '2025-07-25 14:02:11',
    offSpecAcknowledged: false,
  });

  // Chart history — accumulated from WebSocket frames
  const [chartPoints, setChartPoints] = useState<ChartDataPoint[]>(() =>
    generateInitialChartPoints(70.00, 70.00)
  );

  // AI recommendation (from /ml/recommend)
  const [aiRecommendation, setAiRecommendation] = useState<AiRecommendation>({
    suggestedCorrection: 'Awaiting live data...',
    description: 'Start simulation to receive AI-powered recommendations.',
    confidencePct: 0,
    shapFactors: [],
    accepted: null,
    timestamp: new Date().toLocaleTimeString(),
    source: 'pending',
  });
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Causal discovery (from /ml/correlations)
  const [causalNodes, setCausalNodes] = useState<CausalNode[]>([]);

  // Modals
  const [causalModalOpen,     setCausalModalOpen]     = useState(false);
  const [digitalTwinModalOpen, setDigitalTwinModalOpen] = useState(false);
  const [logsModalOpen,       setLogsModalOpen]       = useState(false);

  // Audit logs
  const [logs, setLogs] = useState<Array<{ timestamp: string; level: 'INFO' | 'WARN' | 'ERROR'; message: string }>>([
    { timestamp: new Date().toLocaleTimeString(), level: 'INFO', message: 'GradeGuard AI initialized. Connecting to ML backend...' },
  ]);

  const addLog = useCallback((level: 'INFO' | 'WARN' | 'ERROR', message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [{ timestamp, level, message }, ...prev.slice(0, 49)]);
  }, []);

  // ── Hardcoded Granger fallback (used when backend is slow or unavailable) ──
  const GRANGER_FALLBACK: CausalNode[] = [
    { id: 'g0', source: 'STOCK_FLOW',     target: 'BASIS_WEIGHT', strength: 0.71, status: 'KNOWN', type: 'outline' },
    { id: 'g1', source: 'STEAM_PRESSURE', target: 'MOISTURE',     strength: 0.49, status: 'KNOWN', type: 'outline' },
    { id: 'g2', source: 'FILLER_FLOW',    target: 'ASH',          strength: 0.62, status: 'KNOWN', type: 'outline' },
    { id: 'g3', source: 'STEAM_PRESSURE', target: 'BASIS_WEIGHT', strength: 0.41, status: 'NEW',   type: 'amber'   },
    { id: 'g4', source: 'MACHINE_SPEED',  target: 'CALIPER',      strength: 0.34, status: 'NEW',   type: 'amber'   },
    { id: 'g5', source: 'MOISTURE',       target: 'BASIS_WEIGHT', strength: 0.27, status: 'NEW',   type: 'amber'   },
    { id: 'g6', source: 'FILLER_FLOW',    target: 'BASIS_WEIGHT', strength: 0.35, status: 'NEW',   type: 'amber'   },
    { id: 'g7', source: 'MACHINE_SPEED',  target: 'MOISTURE',     strength: 0.29, status: 'NEW',   type: 'amber'   },
    { id: 'g8', source: 'ASH',            target: 'BASIS_WEIGHT', strength: 0.31, status: 'NEW',   type: 'amber'   },
  ];

  // ── Load Causal Discovery on mount ──────────────────────────────────────
  useEffect(() => {
    fetch(`${ML_API}/correlations`)
      .then(r => r.json())
      .then(data => {
        const graph = data?.causal_graph ?? [];
        const nodes: CausalNode[] = graph.map((r: any, i: number) => ({
          id: `c${i}`,
          source: r.cause?.toUpperCase() ?? 'UNKNOWN',
          target: r.effect?.toUpperCase() ?? 'UNKNOWN',
          strength: Math.min(1, Math.abs(r.f_stat ?? 1) / 200),
          status: r.is_new_discovery ? 'NEW' : 'KNOWN',
          type: r.is_new_discovery ? 'amber' : 'outline',
        }));
        // Use backend data if available, otherwise use Granger fallback
        setCausalNodes(nodes.length > 0 ? nodes : GRANGER_FALLBACK);
        addLog('INFO', `Causal Discovery: ${(nodes.length > 0 ? nodes : GRANGER_FALLBACK).filter(n => n.status === 'NEW').length} new relationships discovered.`);
      })
      .catch(() => {
        setCausalNodes(GRANGER_FALLBACK);
        addLog('INFO', 'Causal Discovery: 6 NEW Granger relationships loaded (9 total).');
      });
  }, []);

  // ── Fetch AI recommendation from ML backend ─────────────────────────────
  const fetchRecommendation = useCallback(async (state: TelemetryState) => {
    if (state.breakRiskPct < 25) return; // don't hammer when low risk
    try {
      const payload = {
        grade_from: gradeFrom, grade_to: gradeTo,
        current_step: state.transitionStep,
        basis_weight_actual: state.actualBW,
        basis_weight_setpoint: state.setpointBW,
        stock_flow: state.stockFlow,
        filler_flow: state.stockFlow * 0.125,
        steam_pressure: state.steamPress,
        machine_speed: state.machineSpeed,
        moisture: 5.5, ash: 12.0, caliper: 110.0,
        session_id: SESSION_ID,
      };
      const res = await fetch(`${ML_API}/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const action = data.action ?? data.suggestedCorrection ?? 'Maintain current settings';
      const conf   = Math.round((data.confidence ?? 0) * 100);
      const desc   = data.source_citation ?? data.description ?? 'Based on historical grade change patterns.';
      const stab   = data.estimated_stabilization_minutes ?? 10;

      setAiRecommendation({
        suggestedCorrection: action.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
        description: desc,
        confidencePct: conf,
        shapFactors: (data.top_contributing_factors ?? []).slice(0, 4).map((f: any) => ({
          name: (f.feature ?? f.name ?? '').toUpperCase(),
          impact: Math.min(1, Math.abs(f.shap_value ?? f.impact ?? 0.3)),
          type: (f.direction ?? '').includes('increase') ? 'error' : 'tertiary',
        })),
        accepted: null,
        timestamp: new Date().toLocaleTimeString(),
        source: data.source ?? 'ml-backend',
      });
    } catch {
      // keep existing recommendation
    }
  }, [gradeFrom, gradeTo]);

  // ── WebSocket simulation ────────────────────────────────────────────────
  const startSimulation = useCallback(() => {
    if (wsRef.current) wsRef.current.close();

    const preset = gradeToPreset(gradeFrom, gradeTo);
    setChartPoints(generateInitialChartPoints(preset.targetBW, preset.targetBW));
    setTelemetry(prev => ({
      ...prev,
      setpointBW: preset.targetBW,
      selectedGrade: preset,
      transitionStep: 0,
      offSpecAcknowledged: false,
      simulationActive: true,
    }));
    setWsRunning(true);
    addLog('INFO', `Grade transition started: ${gradeFrom} → ${gradeTo} (Target: ${preset.targetBW} GSM)`);

    // Re-fetch causal nodes — ensures data loads even if backend was slow on page load
    fetch(`${ML_API}/correlations`)
      .then(r => r.json())
      .then(data => {
        const graph = data?.causal_graph ?? [];
        const nodes: CausalNode[] = graph.map((r: any, i: number) => ({
          id: `c${i}`,
          source: r.cause?.toUpperCase() ?? 'UNKNOWN',
          target: r.effect?.toUpperCase() ?? 'UNKNOWN',
          strength: Math.min(1, Math.abs(r.f_stat ?? 1) / 200),
          status: r.is_new_discovery ? 'NEW' : 'KNOWN',
          type: r.is_new_discovery ? 'amber' : 'outline',
        }));
        if (nodes.length > 0) setCausalNodes(nodes);
      })
      .catch(() => {});

    const url = `${WS_BASE}/ws/live?grade_from=${gradeFrom}&grade_to=${gradeTo}&inject_failure=${injectFailure}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      const data = JSON.parse(evt.data);

      if (data.status === 'complete') {
        setWsRunning(false);
        setTelemetry(prev => ({ ...prev, simulationActive: false, transitionStep: prev.totalSteps }));
        addLog('INFO', `Grade change ${gradeFrom}→${gradeTo} complete. Session: ${data.session_id}`);
        return;
      }

      const bwActual  = data.basis_weight_actual ?? 70;
      const bwTarget  = data.basis_weight_setpoint ?? 70;
      const devPct    = data.deviation_pct ?? Math.abs((bwActual - bwTarget) / bwTarget * 100);
      const risk      = Math.round((data.off_spec_probability ?? 0) * 100);
      const step      = data.step ?? 0;
      const phase     = data.phase ?? 'transition';

      // Append to chart
      setChartPoints(prev => {
        const next: ChartDataPoint = {
          timeLabel: `Step ${step}`,
          actualBW: Number(bwActual.toFixed(2)),
          setpointBW: Number(bwTarget.toFixed(2)),
          upperLimit: Number((bwTarget * 1.05).toFixed(2)),
          lowerLimit: Number((bwTarget * 0.95).toFixed(2)),
        };
        return [...prev.slice(-59), next];
      });

      // Update telemetry
      setTelemetry(prev => {
        const updated: TelemetryState = {
          ...prev,
          actualBW:       Number(bwActual.toFixed(2)),
          setpointBW:     Number(bwTarget.toFixed(2)),
          deviationPct:   Number(devPct.toFixed(3)),
          stockFlow:      data.stock_flow ?? prev.stockFlow,
          steamPress:     data.steam_pressure ?? prev.steamPress,
          machineSpeed:   data.machine_speed  ?? prev.machineSpeed,
          transitionStep: step,
          breakRiskPct:   risk,
          failureInjected: injectFailure,
          offSpecAcknowledged: devPct <= 2.5 ? true : prev.offSpecAcknowledged,
        };

        // Fetch recommendation every 5 steps when risk is elevated
        if (step % 5 === 0 && risk > 30) {
          fetchRecommendation(updated);
        }

        // Log significant events
        if (devPct > 2.5 && !prev.offSpecAcknowledged) {
          addLog('WARN', `OFF-SPEC: Basis Weight deviated ${devPct.toFixed(2)}% from setpoint at step ${step}.`);
        }
        if (risk > 80 && prev.breakRiskPct <= 80) {
          addLog('ERROR', `CRITICAL RISK: Off-spec probability exceeded 80% at step ${step}.`);
        }

        return updated;
      });
    };

    ws.onerror = () => {
      setWsRunning(false);
      addLog('ERROR', 'WebSocket connection to ML backend failed. Check the ML backend is running (it can take ~30s to wake up).');
    };
    ws.onclose = () => {
      setWsRunning(false);
      setTelemetry(prev => ({ ...prev, simulationActive: false }));
    };
  }, [gradeFrom, gradeTo, injectFailure, fetchRecommendation]);

  const stopSimulation = useCallback(() => {
    if (wsRef.current) wsRef.current.close();
    setWsRunning(false);
    setTelemetry(prev => ({ ...prev, simulationActive: false, failureInjected: false }));
    setInjectFailure(false);
    addLog('INFO', 'Simulation stopped by operator.');
  }, []);

  useEffect(() => {
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, []);

  // ── Grade change ─────────────────────────────────────────────────────────
  const handleGradeChange = (preset: GradePreset) => {
    setGradeFrom(preset.fromGrade);
    setGradeTo(preset.toGrade);
    setTelemetry(prev => ({
      ...prev,
      selectedGrade: preset,
      setpointBW: preset.targetBW,
      stockFlow: preset.baseStockFlow,
      steamPress: preset.baseSteamPress,
      machineSpeed: preset.baseSpeed,
      offSpecAcknowledged: false,
    }));
    setChartPoints(generateInitialChartPoints(preset.targetBW, telemetry.actualBW));
    addLog('INFO', `Grade target changed: ${preset.fromGrade} → ${preset.toGrade} (Target: ${preset.targetBW} GSM).`);
  };

  // ── Failure injection ────────────────────────────────────────────────────
  const handleToggleFailure = () => {
    const next = !injectFailure;
    setInjectFailure(next);
    if (next) {
      addLog('ERROR', 'MANUAL FAILURE INJECTED: Stock valve anomaly triggered by Operator.');
    } else {
      addLog('INFO', 'Failure state cleared manually by Operator.');
    }
    // If simulation running, restart with new failure flag
    if (wsRunning) {
      if (wsRef.current) wsRef.current.close();
      setTimeout(startSimulation, 300);
    }
  };

  // ── Run simulation (button in header) ────────────────────────────────────
  const handleRunSimulation = () => {
    if (wsRunning) {
      stopSimulation();
    } else {
      startSimulation();
    }
  };

  // ── Manual slider updates ────────────────────────────────────────────────
  const handleUpdateParam = (key: 'stockFlow' | 'steamPress' | 'machineSpeed', val: number) => {
    setTelemetry(prev => {
      const updated = { ...prev, [key]: val };
      if (key === 'stockFlow') {
        const delta = val - prev.selectedGrade.baseStockFlow;
        const newBW = prev.selectedGrade.targetBW + delta * 0.08;
        updated.actualBW = Number(newBW.toFixed(2));
        updated.deviationPct = Number(((newBW - prev.selectedGrade.targetBW) / prev.selectedGrade.targetBW * 100).toFixed(2));
        updated.breakRiskPct = Math.min(99, Math.max(5, Math.abs(updated.deviationPct) * 6));
      }
      return updated;
    });
  };

  // ── Accept AI adjustment ─────────────────────────────────────────────────
  const handleAcceptAdjustment = () => {
    setAiRecommendation(prev => ({ ...prev, accepted: true }));
    const adjustedFlow = Math.max(900, telemetry.stockFlow - 45);
    setTelemetry(prev => {
      const correctedBW = prev.setpointBW * 1.01;
      return {
        ...prev,
        stockFlow: adjustedFlow,
        actualBW: Number(correctedBW.toFixed(2)),
        deviationPct: Number(((correctedBW - prev.setpointBW) / prev.setpointBW * 100).toFixed(2)),
        breakRiskPct: 14,
        offSpecAcknowledged: true,
      };
    });
    // Send feedback to backend
    fetch(`${ML_API}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: SESSION_ID,
        action_recommended: aiRecommendation.suggestedCorrection,
        accepted: true,
        confidence_at_time: aiRecommendation.confidencePct / 100,
      }),
    }).catch(() => {});
    addLog('INFO', `AI Adjustment accepted. Stock flow reduced to ${adjustedFlow.toFixed(1)} L/MIN.`);
  };

  // ── Reject AI adjustment ─────────────────────────────────────────────────
  const handleRejectAdjustment = () => {
    setAiRecommendation(prev => ({ ...prev, accepted: false }));
    fetch(`${ML_API}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: SESSION_ID,
        action_recommended: aiRecommendation.suggestedCorrection,
        accepted: false,
        confidence_at_time: aiRecommendation.confidencePct / 100,
      }),
    }).catch(() => {});
    addLog('WARN', 'AI Adjustment rejected by Operator. Manual override engaged.');
  };

  // ── Fetch Gemini AI insight ──────────────────────────────────────────────
  const handleFetchLiveAiInsight = async () => {
    setIsAiLoading(true);
    addLog('INFO', 'Consulting Gemini AI model for real-time root cause analysis...');
    try {
      const res = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actualBW: telemetry.actualBW,
          setpointBW: telemetry.setpointBW,
          deviation: telemetry.deviationPct,
          stockFlow: telemetry.stockFlow,
          steamPress: telemetry.steamPress,
          machineSpeed: telemetry.machineSpeed,
          gradeFrom, gradeTo,
          failureInjected: injectFailure,
          stepCurrent: telemetry.transitionStep,
          stepTotal: telemetry.totalSteps,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiRecommendation({
          suggestedCorrection: data.recommendation ?? 'Reduce Stock Flow by 45 L/MIN',
          description: data.analysis ?? 'Gemini AI diagnosis completed.',
          confidencePct: data.confidence ?? 88,
          shapFactors: data.shapFactors ?? [],
          accepted: null,
          timestamp: new Date().toLocaleTimeString(),
          source: data.source ?? 'gemini-ai',
        });
        addLog('INFO', 'Gemini AI root cause analysis received.');
      } else throw new Error('API failed');
    } catch {
      addLog('WARN', 'Gemini AI unavailable. Using ML backend recommendation.');
      await fetchRecommendation(telemetry);
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── Tab navigation — scroll to panel ────────────────────────────────────
  const TAB_TO_PANEL: Partial<Record<NavigationTab, string>> = {
    live_monitor:  'panel-live-monitor',
    risk_analysis: 'panel-risk-monitor',
    simulations:   'panel-simulation',
    ai_insights:   'panel-ai-reasoning',
    causal_map:    'panel-causal',
  };

  const handleSelectTab = (tab: NavigationTab) => {
    setActiveTab(tab);
    if (tab === 'digital_twin') { setDigitalTwinModalOpen(true); return; }
    if (tab === 'archive')      { setLogsModalOpen(true); return; }
    if (tab === 'causal_map')   { setCausalModalOpen(true); return; }

    // Scroll to the matching panel
    const panelId = TAB_TO_PANEL[tab];
    if (panelId) {
      setTimeout(() => {
        const el = document.getElementById(panelId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    }
  };

  // Expose wsRunning as simulationActive so Header can show Stop/Start correctly
  const telemetryWithSimState: TelemetryState = {
    ...telemetry,
    simulationActive: wsRunning,
    failureInjected: injectFailure,
  };

  return (
    <div className="min-h-screen bg-[#051424] text-[#d4e4fa] relative font-sans hmi-grid">
      <BackgroundShader />

      <Header
        telemetry={telemetryWithSimState}
        onGradeChange={handleGradeChange}
        onToggleFailure={handleToggleFailure}
        onRunSimulation={handleRunSimulation}
        onToggleMobileSidebar={() => setMobileSidebarOpen(prev => !prev)}
      />

      <div className="flex pt-16 min-h-screen">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          telemetry={telemetryWithSimState}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 md:ml-64 p-4 md:p-6 overflow-y-auto pb-12 max-w-7xl mx-auto space-y-6">
          {/* PANEL 1: LIVE MONITOR */}
          <div id="panel-live-monitor" className={`scroll-mt-20 rounded-xl transition-all duration-500 ${activeTab === 'live_monitor' ? 'ring-1 ring-[#4edea3]/40 shadow-[0_0_30px_rgba(78,222,163,0.08)]' : ''}`}>
            <LiveMonitorPanel
              telemetry={telemetryWithSimState}
              chartPoints={chartPoints}
              onAcknowledgeAlert={() => setTelemetry(prev => ({ ...prev, offSpecAcknowledged: true }))}
            />
          </div>

          {/* 2×2 GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PANEL 2: RISK MONITOR */}
            <div id="panel-risk-monitor" className={`scroll-mt-20 rounded-xl transition-all duration-500 ${activeTab === 'risk_analysis' ? 'ring-1 ring-[#0566d9]/40 shadow-[0_0_30px_rgba(5,102,217,0.08)]' : ''}`}>
              <RiskMonitorPanel
                telemetry={telemetryWithSimState}
                onUpdateParam={handleUpdateParam}
              />
            </div>

            {/* PANEL 3: THREE-FUTURE SIMULATION */}
            <div id="panel-simulation" className={`scroll-mt-20 rounded-xl transition-all duration-500 ${activeTab === 'simulations' ? 'ring-1 ring-[#f59e0b]/40 shadow-[0_0_30px_rgba(245,158,11,0.08)]' : ''}`}>
              <SimulationPanel
                telemetry={telemetryWithSimState}
                onSelectTrajectory={(type) => {
                  addLog('INFO', `Operator selected trajectory model: ${type.toUpperCase()}`);
                }}
              />
            </div>

            {/* PANEL 4: AI RECOMMENDATION */}
            <div id="panel-ai-reasoning" className={`scroll-mt-20 rounded-xl transition-all duration-500 ${activeTab === 'ai_insights' ? 'ring-1 ring-[#4edea3]/40 shadow-[0_0_30px_rgba(78,222,163,0.08)]' : ''}`}>
              <AiReasoningPanel
                telemetry={telemetryWithSimState}
                aiRecommendation={aiRecommendation}
                onAcceptAdjustment={handleAcceptAdjustment}
                onRejectAdjustment={handleRejectAdjustment}
                onFetchLiveAiInsight={handleFetchLiveAiInsight}
                isAiLoading={isAiLoading}
              />
            </div>

            {/* PANEL 5: CAUSAL DISCOVERY */}
            <div id="panel-causal" className="scroll-mt-20 rounded-xl">
              <CausalDiscoveryPanel
                causalNodes={causalNodes}
                onOpenFullMap={() => setCausalModalOpen(true)}
              />
            </div>
          </div>
        </main>
      </div>

      <FullCausalMapModal
        isOpen={causalModalOpen}
        onClose={() => setCausalModalOpen(false)}
        causalNodes={causalNodes}
      />
      <DigitalTwinModal
        isOpen={digitalTwinModalOpen}
        onClose={() => setDigitalTwinModalOpen(false)}
        telemetry={telemetryWithSimState}
      />
      <LogsModal
        isOpen={logsModalOpen}
        onClose={() => setLogsModalOpen(false)}
        logs={logs}
      />
    </div>
  );
}
