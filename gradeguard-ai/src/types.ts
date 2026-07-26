export type NavigationTab = 
  | 'live_monitor'
  | 'risk_analysis'
  | 'simulations'
  | 'ai_insights'
  | 'causal_map'
  | 'digital_twin'
  | 'archive';

export interface GradePreset {
  id: string;
  fromGrade: string;
  toGrade: string;
  targetBW: number; // GSM
  baseStockFlow: number; // L/min
  baseSteamPress: number; // BAR
  baseSpeed: number; // M/min
}

export interface TelemetryState {
  actualBW: number;
  setpointBW: number;
  deviationPct: number;
  stockFlow: number;
  steamPress: number;
  machineSpeed: number;
  transitionStep: number;
  totalSteps: number;
  breakRiskPct: number;
  failureInjected: boolean;
  selectedGrade: GradePreset;
  simulationActive: boolean;
  frequencyHz: number;
  latencyMs: number;
  lastCalibration: string;
  offSpecAcknowledged: boolean;
}

export interface ChartDataPoint {
  timeLabel: string;
  actualBW: number;
  setpointBW: number;
  upperLimit: number;
  lowerLimit: number;
}

export interface TrajectoryPoint {
  step: number;
  statusQuo: number;
  recommended: number;
  alternative: number;
}

export interface ShapFactor {
  name: string;
  impact: number;
  type: 'error' | 'tertiary';
}

export interface AiRecommendation {
  suggestedCorrection: string;
  description: string;
  confidencePct: number;
  shapFactors: ShapFactor[];
  accepted: boolean | null;
  timestamp: string;
  source: string;
}

export interface CausalNode {
  id: string;
  source: string;
  target: string;
  strength: number;
  status: 'NEW' | 'KNOWN';
  type: 'error' | 'outline' | 'amber';
}

export interface TelemetryHistory {
  points: ChartDataPoint[];
}
