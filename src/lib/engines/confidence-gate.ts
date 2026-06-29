// =============================================================================
// Confidence Gate — TREND-FIRST BET / BET_MEDIUM / WAIT / SKIP
// =============================================================================
// TREND-FIRST POLICY:
//   Confidence is NOT just a number — it must reflect the CURRENT TREND.
//
//   If trend is VERY_STRONG and prediction aligns → lower BET threshold (80%)
//   If trend is WEAK or CHANGING → raise BET threshold (90%)
//   If trend is MIXED → strict thresholds (85%)
//
// This makes the gate ADAPTIVE — it bets more aggressively when the trend
// is strong and aligned, and more conservatively when uncertain.
// =============================================================================

import type { BetAction, CombinedPrediction } from './types';
import { CONFIDENCE_THRESHOLDS } from './types';
import { metaLearner } from './meta-learner';

export class ConfidenceGate {
  /**
   * Apply the confidence gate to a combined prediction.
   * Uses TREND-AWARE thresholds — not fixed.
   */
  evaluate(combined: CombinedPrediction): {
    action: BetAction;
    label: string;
    color: string;
    trendAdjusted: boolean;
    originalThreshold: number;
    adjustedThreshold: number;
  } {
    // Get trend analysis from Meta Learner
    const trend = metaLearner.getLastTrendAnalysis();

    // Default thresholds
    let betThreshold = CONFIDENCE_THRESHOLDS.BET;         // 0.85
    let betMedThreshold = CONFIDENCE_THRESHOLDS.BET_MEDIUM; // 0.70
    let waitThreshold = CONFIDENCE_THRESHOLDS.WAIT;       // 0.55

    let trendAdjusted = false;

    if (trend) {
      // Check if prediction aligns with trend
      const aligns = combined.prediction === trend.trendPrediction;

      if (aligns && trend.strength >= 0.55 && !trend.isChanging) {
        // Strong trend + alignment → LOWER thresholds (bet more aggressively)
        betThreshold = 0.80;
        betMedThreshold = 0.65;
        waitThreshold = 0.50;
        trendAdjusted = true;
      } else if (!aligns || trend.isChanging || trend.strength < 0.25) {
        // Weak/changing trend or misalignment → RAISE thresholds (be conservative)
        betThreshold = 0.90;
        betMedThreshold = 0.75;
        waitThreshold = 0.60;
        trendAdjusted = true;
      }
    }

    // Apply thresholds
    let action: BetAction;
    if (combined.confidence >= betThreshold) action = 'BET';
    else if (combined.confidence >= betMedThreshold) action = 'BET_MEDIUM';
    else if (combined.confidence >= waitThreshold) action = 'WAIT';
    else action = 'SKIP';

    const labels: Record<BetAction, string> = {
      BET: `BET ${combined.prediction.toUpperCase()} (strong)`,
      BET_MEDIUM: `BET ${combined.prediction.toUpperCase()} (medium)`,
      WAIT: 'WAIT — weak signal',
      SKIP: 'SKIP — no signal',
    };
    const colors: Record<BetAction, string> = {
      BET: 'bg-emerald-100 text-emerald-700 border-emerald-300',
      BET_MEDIUM: 'bg-teal-100 text-teal-700 border-teal-300',
      WAIT: 'bg-amber-100 text-amber-700 border-amber-300',
      SKIP: 'bg-gray-100 text-gray-600 border-gray-300',
    };

    return {
      action,
      label: labels[action],
      color: colors[action],
      trendAdjusted,
      originalThreshold: CONFIDENCE_THRESHOLDS.BET,
      adjustedThreshold: betThreshold,
    };
  }

  /** Get threshold config for UI display. */
  getThresholds() {
    return CONFIDENCE_THRESHOLDS;
  }
}

/** Singleton instance. */
export const confidenceGate = new ConfidenceGate();
