import { GradePreset, CausalNode, TrajectoryPoint, ChartDataPoint } from '../types';

export const GRADE_PRESETS: GradePreset[] = [
  { id: 'A1_B1',  fromGrade: 'A1', toGrade: 'B1', targetBW: 70.00, baseStockFlow: 1192.6, baseSteamPress: 4.5, baseSpeed: 900  },
  { id: 'A1_B2',  fromGrade: 'A1', toGrade: 'B2', targetBW: 75.00, baseStockFlow: 1220.0, baseSteamPress: 4.6, baseSpeed: 880  },
  { id: 'A2_B1',  fromGrade: 'A2', toGrade: 'B1', targetBW: 70.00, baseStockFlow: 1180.0, baseSteamPress: 4.4, baseSpeed: 910  },
  { id: 'B1_C1',  fromGrade: 'B1', toGrade: 'C1', targetBW: 85.00, baseStockFlow: 1260.0, baseSteamPress: 4.7, baseSpeed: 860  },
  { id: 'B2_C2',  fromGrade: 'B2', toGrade: 'C2', targetBW: 95.00, baseStockFlow: 1310.0, baseSteamPress: 4.9, baseSpeed: 830  },
  { id: 'C1_C2',  fromGrade: 'C1', toGrade: 'C2', targetBW: 95.00, baseStockFlow: 1325.0, baseSteamPress: 5.1, baseSpeed: 820  },
];


export const INITIAL_CAUSAL_NODES: CausalNode[] = [
  {
    id: 'c1',
    source: 'FILLER_FLOW',
    target: 'BW',
    strength: 0.92,
    status: 'NEW',
    type: 'amber'
  },
  {
    id: 'c2',
    source: 'STEAM_PRESS',
    target: 'SPEED',
    strength: 0.74,
    status: 'KNOWN',
    type: 'outline'
  },
  {
    id: 'c3',
    source: 'VACUUM',
    target: 'MOISTURE',
    strength: 0.88,
    status: 'KNOWN',
    type: 'outline'
  },
  {
    id: 'c4',
    source: 'STOCK_FLOW',
    target: 'DEVIATION',
    strength: 0.95,
    status: 'NEW',
    type: 'amber'
  },
  {
    id: 'c5',
    source: 'ASH_CONTENT',
    target: 'SHEET_TENSILE',
    strength: 0.81,
    status: 'KNOWN',
    type: 'outline'
  }
];

export const generateInitialChartPoints = (setpoint: number, actual: number): ChartDataPoint[] => {
  const points: ChartDataPoint[] = [];
  const count = 12;
  const upperLimit = setpoint * 1.15;
  const lowerLimit = setpoint * 0.85;

  // Generate historical curve leading up to current deviation
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // Smooth transition curve upwards to off-spec
    const val = setpoint + (actual - setpoint) * Math.pow(t, 1.8) + (Math.sin(i * 1.2) * 1.2);
    points.push({
      timeLabel: `T-${(count - i) * 10}s`,
      actualBW: Number(val.toFixed(2)),
      setpointBW: setpoint,
      upperLimit: Number(upperLimit.toFixed(2)),
      lowerLimit: Number(lowerLimit.toFixed(2))
    });
  }
  return points;
};

export const INITIAL_TRAJECTORIES: TrajectoryPoint[] = [
  { step: 0, statusQuo: 80.08, recommended: 80.08, alternative: 80.08 },
  { step: 10, statusQuo: 82.10, recommended: 76.50, alternative: 78.20 },
  { step: 20, statusQuo: 84.50, recommended: 72.80, alternative: 75.10 },
  { step: 30, statusQuo: 86.20, recommended: 70.40, alternative: 72.30 },
  { step: 40, statusQuo: 88.00, recommended: 70.00, alternative: 71.10 },
  { step: 50, statusQuo: 89.50, recommended: 70.00, alternative: 70.50 },
  { step: 60, statusQuo: 91.20, recommended: 70.00, alternative: 70.00 }
];
