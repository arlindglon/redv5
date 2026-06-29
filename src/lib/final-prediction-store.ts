// =============================================================================
// Shared Final Prediction Store
// =============================================================================
// Holds the LATEST Final Prediction (computed by the /api/roulette route on each
// addSpin) so that the GET /api/final-prediction endpoint can return it instantly
// without recomputing or touching the engine.
//
// Updated by the roulette route after every spin. Read by the final-prediction
// route on every GET (polled by the live viewer).
// =============================================================================

export interface FinalPredictionRecord {
  /** Serial number — how many spins have been entered (total spin count) */
  serialNumber: number;
  /** Spin number — the number that was ENTERED to produce this prediction (0-36) */
  spinNumber: number;
  /** The Final Prediction color: "RED" or "BLACK" (null if < 6 spins) */
  finalPrediction: 'RED' | 'BLACK' | null;
  /** The AI Combined Prediction color */
  aiCombined: 'RED' | 'BLACK' | null;
  /** Survivor X displayed decision: "BET WIN" | "BET MISS" | "WAIT" | "SKIP" | "—" */
  sxDecision: string;
  /** Fusion source string */
  source: string;
  /** ISO timestamp of when this prediction was computed */
  timestamp: string;
  /** Running tally */
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  /** Previous result (the spin that was just evaluated) */
  lastResult: 'WIN' | 'MISS' | null;
  /** Session ID */
  sessionId: string;
}

let currentRecord: FinalPredictionRecord = {
  serialNumber: 0,
  spinNumber: 0,
  finalPrediction: null,
  aiCombined: null,
  sxDecision: '—',
  source: '',
  timestamp: new Date().toISOString(),
  wins: 0,
  losses: 0,
  streak: 0,
  bestStreak: 0,
  lastResult: null,
  sessionId: 'default',
};

let listeners: Array<() => void> = [];

export function setFinalPrediction(record: FinalPredictionRecord): void {
  currentRecord = record;
  // Notify any SSE listeners
  for (const cb of listeners) {
    try { cb(); } catch { /* ignore */ }
  }
}

export function getFinalPrediction(): FinalPredictionRecord {
  return currentRecord;
}

export function addFinalPredictionListener(cb: () => void): () => void {
  listeners.push(cb);
  return () => {
    listeners = listeners.filter(l => l !== cb);
  };
}
