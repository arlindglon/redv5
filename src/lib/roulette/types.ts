// =============================================================================
// Roulette AI Prediction Engine — RED / BLACK Edition
// =============================================================================
// The full system now predicts the COLOR of the next spin (red / black).
// Green (0) is the house edge — a loss for both colors.
// The old dozen-based prediction + "remove 6 numbers" exclusion is GONE.
// =============================================================================

/** A bettable color. 0 (green) is NOT bettable — it's always a loss. */
export type Color = 'red' | 'black';

/** Result of a spin including green (house edge). */
export type SpinColor = Color | 'green';

export type PatternType =
  | 'color-pattern' | 'markov' | 'bayesian' | 'gap' | 'due'
  | 'streak' | 'oscillation' | 'chi-square' | 'recovery'
  | 'hot' | 'meta-selected' | 'ensemble-fusion' | 'adaptive'
  | 'survivor-x' | 'wait' | 'frequency';

/** A single-color prediction (RED or BLACK) with confidence + metadata. */
export interface Prediction {
  color: Color;
  label: string;
  patternType: PatternType;
  confidence: number;
  source?: string;
}

export interface SystemPrediction {
  system1: Prediction;
  system2: Prediction;
  system3: Prediction;
  combined: Prediction;
  patternKey: string;
  patternType: PatternType;
  metaInfo?: MetaPredictionInfo;
}

export interface SpinRecord {
  number: number;
  color: SpinColor;
  timestamp: number;
}

export interface SessionStats {
  totalSpins: number;
  system1Stats: SystemStatDetail;
  system2Stats: SystemStatDetail;
  system3Stats: SystemStatDetail;
  combinedStats: SystemStatDetail;
  colorDistribution: Record<string, number>;
  recentAccuracy: number;
  entropyScore: number;
  signalQuality: number;
}

export interface SystemStatDetail {
  totalPredictions: number;
  correctPredictions: number;
  winRate: number;
  totalScore: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MetaPredictionInfo {
  dominantSource: string;
  agreementLevel: number;
  entropyScore: number;
  signalQuality: number;
  bayesianConfidence: number;
  anomalyDetected: boolean;
  metaSelectedSystem: string;
  fusionWeights: Record<string, number>;
}

export interface EntropyState {
  recentEntropy: number;
  averageEntropy: number;
  entropyTrend: 'increasing' | 'decreasing' | 'stable';
  noiseLevel: 'low' | 'medium' | 'high';
}

export interface WindowedPerformance {
  window5: number;
  window10: number;
  window20: number;
  trend: 'improving' | 'declining' | 'stable';
}

// =============================================================================
// Color constants & helpers
// =============================================================================

export const RED_NUMBERS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
export const BLACK_NUMBERS = [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35];

/** Returns the color of a roulette number (0 = green / house edge). */
export function getColor(num: number): SpinColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.includes(num) ? 'red' : 'black';
}

/** Bettable color only (green treated as null — not bettable). */
export function getBettableColor(num: number): Color | null {
  if (num === 0) return null;
  return RED_NUMBERS.includes(num) ? 'red' : 'black';
}

export function isRed(num: number): boolean {
  return RED_NUMBERS.includes(num);
}

export function isBlack(num: number): boolean {
  return BLACK_NUMBERS.includes(num);
}

export function colorLabel(c: SpinColor): string {
  if (c === 'red') return 'RED';
  if (c === 'black') return 'BLACK';
  return 'GREEN (0)';
}

/** Opposite color (used for streak-break / mean-reversion signals). */
export function opposite(c: Color): Color {
  return c === 'red' ? 'black' : 'red';
}

// =============================================================================
// Kept for number-pad display only (the pad still colors numbers by dozen group)
// — NOT used by the prediction engine anymore.
// =============================================================================

export type Dozen = 0 | 1 | 2 | 3;

export const DOZEN_RANGES = {
  0: [0, 0], 1: [1, 12], 2: [13, 24], 3: [25, 36],
} as const;

export const DOZEN_LABELS: Record<number, string> = {
  0: 'Zero', 1: '1st Dozen (1-12)', 2: '2nd Dozen (13-24)', 3: '3rd Dozen (25-36)',
};

export function getDozen(num: number): Dozen {
  if (num === 0) return 0;
  if (num >= 1 && num <= 12) return 1;
  if (num >= 13 && num <= 24) return 2;
  if (num >= 25 && num <= 36) return 3;
  return 0;
}
