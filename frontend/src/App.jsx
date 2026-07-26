import React, { useState, useEffect, useRef, useCallback } from 'react';
import './index.css';
import {
  LiveMonitorPanel,
  RiskGaugePanel,
  CounterfactualPanel,
  RecommendationPanel,
  CorrelationPanel
} from './components.jsx';

const GRADES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const WS_URL = 'ws://localhost:8000/ws/live';
const SESSION_ID = `session_${Date.now().toString(36)}`;

export default function App() {
  const [gradeFrom, setGradeFrom] = useState('A1');
  const [gradeTo, setGradeTo]     = useState('B1');
  const [injectFailure, setInjectFailure] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [chartHistory, setChartHistory] = useState([]);   // accumulated for chart
  const [currentState, setCurrentState] = useState(null); // latest single frame
  const [backendOnline, setBackendOnline] = useState(false);
  const [completionMsg, setCompletionMsg] = useState(null);
  const [riskLevel, setRiskLevel] = useState('LOW');

  const wsRef = useRef(null);

  useEffect(() => {
    fetch('http://localhost:8000/health')
      .then(r => r.json())
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  }, []);

  const startSimulation = useCallback(() => {
    if (wsRef.current) wsRef.current.close();
    setChartHistory([]);
    setCurrentState(null);
    setCompletionMsg(null);
    setIsRunning(true);
    setRiskLevel('LOW');

    const wsUrl = `${WS_URL}?grade_from=${gradeFrom}&grade_to=${gradeTo}&inject_failure=${injectFailure}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      const data = JSON.parse(evt.data);
      if (data.status === 'complete') {
        setIsRunning(false);
        setCompletionMsg(`Grade change ${gradeFrom}→${gradeTo} complete. Session: ${data.session_id}`);
        return;
      }

      // Accumulate chart history (keep last 60 points)
      setChartHistory(prev => [...prev.slice(-59), {
        step: data.step,
        basis_weight_actual: data.basis_weight_actual,
        basis_weight_setpoint: data.basis_weight_setpoint,
      }]);

      // Update risk level for styling
      const prob = data.off_spec_probability ?? 0;
      setRiskLevel(prob > 0.65 ? 'HIGH' : prob > 0.4 ? 'MEDIUM' : 'LOW');

      // Update current state for recommendation/counterfactual panels
      setCurrentState({
        grade_from:             data.grade_from,
        grade_to:               data.grade_to,
        current_step:           data.step,
        basis_weight_actual:    data.basis_weight_actual,
        basis_weight_setpoint:  data.basis_weight_setpoint,
        stock_flow:             data.stock_flow,
        filler_flow:            data.stock_flow * 0.125,
        steam_pressure:         data.steam_pressure,
        machine_speed:          data.machine_speed ?? 900,
        moisture:               data.moisture ?? 5.5,
        ash:                    data.ash ?? 12.0,
        caliper:                data.caliper ?? 110.0,
        off_spec_probability:   data.off_spec_probability,
        is_off_spec:            data.is_off_spec,
        deviation_pct:          data.deviation_pct,
        phase:                  data.phase,
        step:                   data.step,
        session_id:             SESSION_ID,
      });
    };

    ws.onerror = () => setIsRunning(false);
    ws.onclose = () => { if (isRunning) setIsRunning(false); };
  }, [gradeFrom, gradeTo, injectFailure]);

  const stopSimulation = () => {
    if (wsRef.current) wsRef.current.close();
    setIsRunning(false);
  };

  useEffect(() => {
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, []);

  const isHighRisk = riskLevel === 'HIGH';

  return (
    <div className={`app-shell ${isHighRisk && isRunning ? 'app-alert' : ''}`}>

      {/* ── Header ── */}
      <header className="header">
        <div className="header-brand">
          <div className="brand-logo">GG</div>
          <div>
            <div className="brand-name">GradeGuard AI</div>
            <div className="brand-subtitle">Grade Change Intelligence · Honeywell QCS</div>
          </div>
        </div>

        <div className="header-controls">
          <div className="grade-selector">
            <select value={gradeFrom} onChange={e => setGradeFrom(e.target.value)} disabled={isRunning}>
              {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <span className="grade-arrow">→</span>
            <select value={gradeTo} onChange={e => setGradeTo(e.target.value)} disabled={isRunning}>
              {GRADES.filter(g => g !== gradeFrom).map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <label className="toggle-label">
            <input
              type="checkbox"
              checked={injectFailure}
              onChange={e => setInjectFailure(e.target.checked)}
              disabled={isRunning}
              style={{ accentColor: '#ff3d71' }}
            />
            Inject Failure
          </label>

          {!isRunning ? (
            <button className="btn btn-primary" onClick={startSimulation} id="btn-start-simulation">
              ▶ Start Simulation
            </button>
          ) : (
            <button className="btn btn-danger" onClick={stopSimulation} id="btn-stop-simulation">
              ■ Stop
            </button>
          )}

          <span className={`status-pill ${backendOnline ? 'online' : ''} ${isRunning ? 'simulating' : ''}`}>
            {isRunning ? '● Simulating' : backendOnline ? '● Online' : '○ Offline'}
          </span>
        </div>
      </header>

      {/* ── Completion Banner ── */}
      {completionMsg && (
        <div className="completion-banner">
          <span>✓ {completionMsg}</span>
          <button className="btn btn-ghost" onClick={() => setCompletionMsg(null)}>✕</button>
        </div>
      )}

      {/* ── Dashboard Grid ── */}
      <main className="dashboard">
        {/* TOP ROW: Live Chart spans wide + Risk Monitor */}
        <div className="grid-top">
          <LiveMonitorPanel
            chartHistory={chartHistory}
            currentState={currentState}
            gradeFrom={gradeFrom}
            gradeTo={gradeTo}
            isRunning={isRunning}
          />
          <RiskGaugePanel currentState={currentState} isRunning={isRunning} />
        </div>

        {/* BOTTOM ROW: CF Simulation + Recommendation + Correlations */}
        <div className="grid-bottom">
          <CounterfactualPanel currentState={currentState} />
          <RecommendationPanel currentState={currentState} sessionId={SESSION_ID} />
          <CorrelationPanel />
        </div>
      </main>
    </div>
  );
}
