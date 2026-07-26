import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';

const API = 'http://localhost:8000';

// ── Tooltip ──────────────────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#0d1526', border: '1px solid #1e2d47',
      borderRadius: 6, padding: '8px 12px', fontSize: 11, color: '#8899bb'
    }}>
      <div style={{ color: '#c8d6f0', marginBottom: 4 }}>Step {label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toFixed(3) : p.value}</strong>
        </div>
      ))}
    </div>
  );
};

// ── Live BW Monitor ───────────────────────────────────────────────────────────
export function LiveMonitorPanel({ chartHistory = [], currentState, gradeFrom, gradeTo, isRunning }) {
  const bwActual   = currentState?.basis_weight_actual   ?? 0;
  const bwTarget   = currentState?.basis_weight_setpoint ?? 70;
  const deviation  = currentState?.deviation_pct         ?? 0;
  const phase      = currentState?.phase                 ?? (isRunning ? 'CONNECTING' : 'IDLE');
  const isOffSpec  = deviation > 2.5;

  return (
    <div className={`panel panel-live ${isOffSpec && isRunning ? 'panel-offspec' : ''}`}>
      {/* Panel Header */}
      <div className="panel-header">
        <div className="panel-title">
          <span className="panel-icon">📊</span>
          Live Basis Weight Monitor
        </div>
        <div className="phase-badge" data-phase={phase?.toLowerCase()}>
          {phase?.replace('_', ' ')}
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-row">
        <div className="kpi">
          <div className="kpi-label">Actual BW</div>
          <div className={`kpi-value ${isOffSpec ? 'kpi-red' : 'kpi-green'}`}>
            {bwActual > 0 ? bwActual.toFixed(2) : '—'}
          </div>
          <div className="kpi-unit">g/m²</div>
        </div>
        <div className="kpi-divider" />
        <div className="kpi">
          <div className="kpi-label">Setpoint</div>
          <div className="kpi-value kpi-blue">{bwTarget.toFixed(2)}</div>
          <div className="kpi-unit">g/m²</div>
        </div>
        <div className="kpi-divider" />
        <div className="kpi">
          <div className="kpi-label">Deviation</div>
          <div className={`kpi-value ${deviation > 5 ? 'kpi-red' : deviation > 2.5 ? 'kpi-amber' : 'kpi-green'}`}>
            {deviation > 0 ? deviation.toFixed(3) : '—'}
          </div>
          <div className="kpi-unit">%</div>
        </div>
        <div className="kpi-divider" />
        <div className="kpi">
          <div className="kpi-label">Grade</div>
          <div className="kpi-value kpi-blue" style={{ fontSize: 14 }}>
            {gradeFrom} → {gradeTo}
          </div>
          <div className="kpi-unit">transition</div>
        </div>
      </div>

      {/* Off-spec alert */}
      {isOffSpec && isRunning && (
        <div className="alert-strip">
          ⚠ OFF-SPEC — Basis Weight deviated {deviation.toFixed(2)}% from setpoint (threshold: 2.5%)
        </div>
      )}

      {/* Chart */}
      <div className="chart-wrap">
        {chartHistory.length === 0 ? (
          <div className="chart-empty">
            <div style={{ fontSize: 32, marginBottom: 8 }}>📈</div>
            <div>Press ▶ Start Simulation to begin live monitoring</div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartHistory} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2540" />
              <XAxis dataKey="step" stroke="#2d3f5e" tick={{ fontSize: 10, fill: '#4a5568' }} label={{ value: 'Timestep', position: 'insideBottomRight', offset: -5, fill: '#4a5568', fontSize: 10 }} />
              <YAxis stroke="#2d3f5e" tick={{ fontSize: 10, fill: '#8899bb' }} domain={['auto', 'auto']} width={42} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} formatter={v => <span style={{ color: '#8899bb' }}>{v}</span>} />
              <ReferenceLine y={bwTarget * 1.025} stroke="#ff3d71" strokeDasharray="5 3" strokeWidth={1} label={{ value: '+2.5%', fill: '#ff3d71', fontSize: 9 }} />
              <ReferenceLine y={bwTarget * 0.975} stroke="#ff3d71" strokeDasharray="5 3" strokeWidth={1} label={{ value: '-2.5%', fill: '#ff3d71', fontSize: 9 }} />
              <ReferenceLine y={bwTarget} stroke="#0095ff" strokeDasharray="8 4" strokeWidth={1.5} label={{ value: 'Target', fill: '#0095ff', fontSize: 9 }} />
              <Line type="monotone" dataKey="basis_weight_actual" name="Basis Weight" stroke="#00d68f" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: '#00d68f' }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ── Risk Gauge ────────────────────────────────────────────────────────────────
export function RiskGaugePanel({ currentState, isRunning }) {
  const prob       = currentState?.off_spec_probability ?? 0;
  const pct        = Math.round(prob * 100);
  const stock      = currentState?.stock_flow    ?? 0;
  const steam      = currentState?.steam_pressure ?? 0;
  const speed      = currentState?.machine_speed  ?? 0;
  const step       = currentState?.current_step   ?? 0;

  const level  = pct > 65 ? 'HIGH' : pct > 40 ? 'MEDIUM' : 'LOW';
  const color  = pct > 65 ? '#ff3d71' : pct > 40 ? '#ffaa00' : '#00d68f';
  const glow   = pct > 65 ? '0 0 40px rgba(255,61,113,0.4)' : pct > 40 ? '0 0 30px rgba(255,170,0,0.3)' : '0 0 20px rgba(0,214,143,0.2)';

  const circumference = 2 * Math.PI * 52;
  const dash = circumference * (1 - pct / 100);

  return (
    <div className="panel panel-risk">
      <div className="panel-header">
        <div className="panel-title"><span className="panel-icon">⚡</span>Risk Monitor</div>
        <div className={`risk-badge risk-${level.toLowerCase()}`}>{level}</div>
      </div>

      {/* Circular gauge */}
      <div style={{ display: 'flex', justifyContent: 'center', padding: '16px 0 8px' }}>
        <div style={{ position: 'relative', width: 130, height: 130 }}>
          <svg width="130" height="130" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="65" cy="65" r="52" fill="none" stroke="#1a2540" strokeWidth="10" />
            <circle
              cx="65" cy="65" r="52" fill="none"
              stroke={color} strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={isRunning ? dash : circumference}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.5s ease', filter: `drop-shadow(${glow})` }}
            />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: 800, color, lineHeight: 1, fontFamily: 'monospace' }}>
              {isRunning ? `${pct}%` : '—'}
            </div>
            <div style={{ fontSize: 10, color: '#4a5568', marginTop: 2 }}>off-spec prob</div>
            <div style={{ fontSize: 9, color: '#4a5568' }}>next 5 min</div>
          </div>
        </div>
      </div>

      {/* Sensor readouts */}
      <div className="sensor-grid">
        <div className="sensor-item">
          <div className="sensor-label">STOCK FLOW</div>
          <div className="sensor-value">{isRunning ? stock.toFixed(1) : '—'}</div>
          <div className="sensor-unit">L/min</div>
        </div>
        <div className="sensor-item">
          <div className="sensor-label">STEAM PRESS</div>
          <div className="sensor-value">{isRunning ? steam.toFixed(1) : '—'}</div>
          <div className="sensor-unit">bar</div>
        </div>
        <div className="sensor-item">
          <div className="sensor-label">MACH SPEED</div>
          <div className="sensor-value">{isRunning ? speed.toFixed(0) : '—'}</div>
          <div className="sensor-unit">m/min</div>
        </div>
        <div className="sensor-item">
          <div className="sensor-label">STEP</div>
          <div className="sensor-value">{isRunning ? step : '—'}</div>
          <div className="sensor-unit">/ 60</div>
        </div>
      </div>
    </div>
  );
}

// ── Counterfactual Panel ──────────────────────────────────────────────────────
export function CounterfactualPanel({ currentState }) {
  const [cfData, setCfData]   = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentState?.basis_weight_actual) return;
    const timer = setTimeout(() => {
      setLoading(true);
      axios.post(`${API}/counterfactual`, currentState)
        .then(r => { setCfData(r.data); setLoading(false); })
        .catch(() => setLoading(false));
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentState?.step]);

  const chartData = cfData ? cfData.do_nothing.map((pt, i) => ({
    step: pt.step,
    'Do Nothing':  pt.bw,
    'Recommended': cfData.recommended?.trajectory?.[i]?.bw ?? null,
    'Alternative': cfData.alternative?.trajectory?.[i]?.bw  ?? null,
  })) : [];

  const rec = cfData?.recommended;
  const dn  = cfData;

  return (
    <div className="panel panel-cf">
      <div className="panel-header">
        <div className="panel-title"><span className="panel-icon">🔮</span>Three-Future Simulation</div>
        <div style={{ display: 'flex', gap: 10, fontSize: 10, color: '#4a5568' }}>
          <span style={{ color: '#ff3d71' }}>● Do Nothing</span>
          <span style={{ color: '#00d68f' }}>● Recommended</span>
          <span style={{ color: '#ffaa00' }}>● Alternative</span>
        </div>
      </div>

      {/* Summary cards */}
      {cfData && (
        <div className="cf-cards">
          <div className="cf-card cf-card-red">
            <div className="cf-card-label">If Do Nothing</div>
            <div className="cf-card-value">{dn.worst_case_deviation?.toFixed(1)}% max</div>
            <div className="cf-card-sub">deviation</div>
          </div>
          <div className="cf-card cf-card-green">
            <div className="cf-card-label">Recommended</div>
            <div className="cf-card-value">{rec?.action_name?.replace(/_/g,' ')}</div>
            <div className="cf-card-sub">{rec?.estimated_stabilization_min} min · {Math.round((rec?.confidence ?? 0) * 100)}% conf</div>
          </div>
          <div className="cf-card cf-card-amber">
            <div className="cf-card-label">Time Saved</div>
            <div className="cf-card-value">{dn.savings_minutes} min</div>
            <div className="cf-card-sub">vs. do nothing</div>
          </div>
        </div>
      )}

      <div className="chart-wrap" style={{ height: 170 }}>
        {loading && <div className="chart-empty" style={{ height: 170 }}>Simulating futures...</div>}
        {!loading && cfData && (
          <ResponsiveContainer width="100%" height={170}>
            <LineChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2540" />
              <XAxis dataKey="step" stroke="#2d3f5e" tick={{ fontSize: 9, fill: '#4a5568' }} />
              <YAxis stroke="#2d3f5e" tick={{ fontSize: 9, fill: '#8899bb' }} domain={['auto', 'auto']} width={38} />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={currentState?.basis_weight_setpoint} stroke="#0095ff" strokeDasharray="6 3" strokeWidth={1} />
              <Line type="monotone" dataKey="Do Nothing"  stroke="#ff3d71" strokeWidth={2}   dot={false} strokeDasharray="6 3" />
              <Line type="monotone" dataKey="Recommended" stroke="#00d68f" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="Alternative" stroke="#ffaa00" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
        )}
        {!loading && !cfData && (
          <div className="chart-empty" style={{ height: 170 }}>Waiting for live data...</div>
        )}
      </div>
    </div>
  );
}

// ── Recommendation Panel ──────────────────────────────────────────────────────
export function RecommendationPanel({ currentState, sessionId }) {
  const [rec, setRec]           = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading]   = useState(false);

  useEffect(() => {
    if (!currentState?.basis_weight_actual) return;
    if ((currentState?.off_spec_probability ?? 0) < 0.3) return; // only fetch when risk matters
    const timer = setTimeout(() => {
      setLoading(true);
      setFeedback(null);
      axios.post(`${API}/recommend`, currentState)
        .then(r => { setRec(r.data); setLoading(false); })
        .catch(() => setLoading(false));
    }, 500);
    return () => clearTimeout(timer);
  }, [currentState?.step]);

  const sendFeedback = (accepted) => {
    if (!rec) return;
    axios.post(`${API}/feedback`, {
      session_id: sessionId,
      recommendation_id: rec.recommendation_id,
      action_recommended: rec.action,
      accepted,
      confidence_at_time: rec.confidence,
    }).then(r => setFeedback({ accepted, confidence: r.data.updated_confidence }));
  };

  return (
    <div className="panel panel-rec">
      <div className="panel-header">
        <div className="panel-title"><span className="panel-icon">⚡</span>AI Recommendation</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <span className="badge-tag badge-hist">HISTORICAL</span>
          <span className="badge-tag badge-recipe">RECIPE VALID</span>
        </div>
      </div>

      {loading && <div className="rec-loading">Analyzing patterns...</div>}

      {!loading && !rec && (
        <div className="rec-empty">
          <div style={{ fontSize: 28 }}>🤖</div>
          <div>Recommendation appears when risk &gt; 30%</div>
          <div style={{ fontSize: 10, color: '#2d3f5e', marginTop: 4 }}>Start simulation and inject failure to trigger</div>
        </div>
      )}

      {!loading && rec && (
        <div className="rec-body">
          {/* Action */}
          <div className="rec-action">
            <div className="rec-action-icon">⚡</div>
            <div>
              <div className="rec-action-name">{rec.action?.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</div>
              <div className="rec-action-sub">{rec.action_description || rec.action}</div>
            </div>
          </div>

          {/* Confidence bar */}
          <div className="rec-confidence">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ fontSize: 10, color: '#4a5568' }}>Confidence</span>
              <span style={{ fontSize: 11, color: '#00d68f', fontWeight: 700 }}>{Math.round((rec.confidence ?? 0) * 100)}%</span>
            </div>
            <div className="conf-bar-bg">
              <div className="conf-bar-fill" style={{ width: `${Math.round((rec.confidence ?? 0) * 100)}%` }} />
            </div>
          </div>

          {/* Stabilization */}
          <div className="rec-stat-row">
            <div className="rec-stat">
              <span className="rec-stat-icon">⏱</span>
              Est. stabilization: <strong style={{ color: '#00d68f' }}>{rec.estimated_stabilization_minutes} min</strong>
            </div>
          </div>

          {/* Source citation */}
          <div className="rec-citation">
            <div className="rec-citation-label">SOURCE OF INFERENCE</div>
            <div className="rec-citation-text">{rec.source_citation}</div>
          </div>

          {/* SHAP factors */}
          {rec.top_contributing_factors?.length > 0 && (
            <div className="rec-shap">
              <div className="rec-shap-label">TOP CONTRIBUTING FACTORS (SHAP)</div>
              {rec.top_contributing_factors.slice(0, 4).map((f, i) => (
                <div key={i} className="shap-row">
                  <span className="shap-name">{f.feature}</span>
                  <div className="shap-bar-bg">
                    <div
                      className="shap-bar-fill"
                      style={{
                        width: `${Math.min(100, Math.abs(f.shap_value) * 200)}%`,
                        background: f.direction?.includes('increases') ? '#ff3d71' : '#00d68f'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Feedback */}
          {!feedback ? (
            <div className="rec-feedback">
              <button className="btn-feedback btn-accept" onClick={() => sendFeedback(true)}>✓ Accept</button>
              <button className="btn-feedback btn-reject" onClick={() => sendFeedback(false)}>✗ Reject</button>
            </div>
          ) : (
            <div className={`feedback-recorded ${feedback.accepted ? 'feedback-accepted' : 'feedback-rejected'}`}>
              {feedback.accepted ? '✓ Accepted' : '✗ Rejected'} — Model confidence updated to {Math.round(feedback.confidence * 100)}%
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Correlation / Causal Discovery Panel ──────────────────────────────────────
export function CorrelationPanel() {
  const [data, setData] = useState(null);

  useEffect(() => {
    axios.get(`${API}/correlations`)
      .then(r => setData(r.data))
      .catch(() => {});
  }, []);

  const graph = data?.causal_graph ?? [];
  const newOnes = graph.filter(r => r.is_new_discovery);
  const known   = graph.filter(r => !r.is_new_discovery);

  return (
    <div className="panel panel-corr">
      <div className="panel-header">
        <div className="panel-title"><span className="panel-icon">🔗</span>Causal Discovery</div>
        <span className="badge-tag badge-granger">GRANGER</span>
      </div>

      {/* Key insight */}
      {data?.key_insight && (
        <div className="insight-box">
          {data.key_insight}
        </div>
      )}

      <div className="corr-list">
        {/* New discoveries first */}
        {newOnes.map((r, i) => (
          <div key={i} className="corr-row corr-new">
            <div className="corr-relation">
              <span className="corr-cause">{r.cause}</span>
              <span className="corr-arrow">→</span>
              <span className="corr-effect">{r.effect}</span>
            </div>
            <div className="corr-meta">
              lag: {r.lag_minutes} min · F={r.f_stat?.toFixed(1)} · p={r.p_value?.toFixed(3)} · {r.direction}
            </div>
            <span className="badge-new">★ NEW</span>
          </div>
        ))}
        {/* Known relationships */}
        {known.slice(0, 4).map((r, i) => (
          <div key={i} className="corr-row corr-known">
            <div className="corr-relation">
              <span className="corr-cause">{r.cause}</span>
              <span className="corr-arrow">→</span>
              <span className="corr-effect">{r.effect}</span>
            </div>
            <div className="corr-meta">
              lag: {r.lag_minutes} min · F={r.f_stat?.toFixed(1)} · p={r.p_value?.toFixed(3)} · {r.strength}
            </div>
            <span className="badge-known">KNOWN</span>
          </div>
        ))}
      </div>

      <div className="corr-footer">
        {newOnes.length} new discoveries · {known.length} confirmed relationships
      </div>
    </div>
  );
}
