// =============================================================================
// AI Combined Engine — Weighted Ensemble Voting
// =============================================================================
// Does NOT simply average outputs. Performs weighted voting:
//
//   RED_SCORE   = Σ(engine_red_confidence × engine_weight)
//   BLACK_SCORE = Σ(engine_black_confidence × engine_weight)
//
// Winner becomes the AI Combined Prediction.
// Weights come from the Meta Learner (dynamic, based on recent performance).
// =============================================================================

import type { IEngine, EngineOutput, CombinedPrediction, MetaLearnerAnalysis, ContextVector, Color } from './types';
import { engineRegistry } from './engine-registry';
import { metaLearner } from './meta-learner';

class AICombinedEngine {
  /**
   * Run all registered engines, compute weighted scores, and produce a combined prediction.
   *
   * @param spins - Spin history (chronological)
   * @param consecutiveMisses - Current consecutive miss count (for context)
   * @returns CombinedPrediction or null if no engines produced output
   */
  predict(spins: number[], consecutiveMisses: number = 0): CombinedPrediction | null {
    const engines = engineRegistry.getAll();
    if (engines.length === 0) return null;

    // Step 1: Build context vector
    const context = metaLearner.buildContext(spins, consecutiveMisses);

    // Step 2: Run all engines FIRST (need their predictions for trend alignment)
    const engineResults = engineRegistry.predictAll(spins);
    if (engineResults.length === 0) return null;

    const engineOutputs: EngineOutput[] = engineResults.map(r => r.output);

    // Step 3: Collect engine predictions for trend-first weighting
    const enginePredictions: Record<string, Color> = {};
    for (const { engine, output } of engineResults) {
      enginePredictions[engine.id] = output.color;
    }

    // Step 4: Get TREND-FIRST dynamic weights from Meta Learner
    // Pass spins + engine predictions so Meta Learner can do trend alignment
    const metaAnalysis = metaLearner.computeWeights(engines, context, spins, enginePredictions);

    // Step 5: Apply weights to engines (update their stored weight for stats)
    for (const { engine, output } of engineResults) {
      const weight = metaAnalysis.recommendedWeights[engine.id] ?? (1 / engines.length);
      output.engineId = engine.id;
      if ('setWeight' in engine && typeof (engine as { setWeight: (w: number) => void }).setWeight === 'function') {
        (engine as { setWeight: (w: number) => void }).setWeight(weight);
      }
    }

    // Step 6: Compute RED_SCORE and BLACK_SCORE with TREND BOOST
    let redScore = 0;
    let blackScore = 0;
    const engineWeights: Record<string, number> = {};

    // Get trend analysis for trend-boosted scoring
    const trendAnalysis = metaLearner.getLastTrendAnalysis();

    for (const { engine, output } of engineResults) {
      let weight = metaAnalysis.recommendedWeights[engine.id] ?? (1 / engines.length);
      engineWeights[engine.id] = weight;

      const redConf = output.color === 'red' ? output.confidence : (1 - output.confidence);
      const blackConf = output.color === 'black' ? output.confidence : (1 - output.confidence);

      // TREND BOOST: If engine aligns with trend, boost its contribution
      if (trendAnalysis && output.color === trendAnalysis.trendPrediction) {
        weight *= trendAnalysis.weightMultiplier;
      } else if (trendAnalysis && output.color !== trendAnalysis.trendPrediction) {
        weight *= (2 - trendAnalysis.weightMultiplier); // penalize
      }

      redScore += redConf * weight;
      blackScore += blackConf * weight;
    }

    // Step 7: Add TREND SIGNAL directly to scores (trend is the primary signal)
    if (trendAnalysis) {
      const trendWeight = trendAnalysis.strength * 0.3; // trend contributes up to 30% extra
      if (trendAnalysis.trendPrediction === 'red') {
        redScore += trendWeight * trendAnalysis.trendConfidence;
      } else {
        blackScore += trendWeight * trendAnalysis.trendConfidence;
      }
    }

    // Step 8: Determine winner
    const total = redScore + blackScore || 1;
    const prediction: Color = redScore >= blackScore ? 'red' : 'black';
    let confidence = Math.max(redScore, blackScore) / total;

    // If trend is changing, reduce confidence (uncertainty)
    if (trendAnalysis?.isChanging) {
      confidence *= 0.8;
    }

    return {
      prediction,
      confidence: Math.max(0.3, Math.min(0.95, confidence)),
      redScore,
      blackScore,
      engineOutputs,
      engineWeights,
      metaLearnerAnalysis: metaAnalysis,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Feed an outcome to all engines for learning + record context for Meta Learner.
   */
  learn(
    spins: number[],
    actualColor: Color | null,
    enginePredictions: Record<string, Color>,
    consecutiveMisses: number = 0,
  ): void {
    // Build context for this spin
    const context = metaLearner.buildContext(spins, consecutiveMisses);

    // Feed outcome to each engine + record context performance
    for (const [engineId, predictedColor] of Object.entries(enginePredictions)) {
      const wasCorrect = actualColor !== null && predictedColor === actualColor;
      // Record in Meta Learner for context-based learning
      metaLearner.recordOutcome(context, engineId, wasCorrect);
    }

    // Feed to all engines for their own learning
    engineRegistry.learnAll(actualColor, enginePredictions);
  }

  /**
   * Get stats from all engines + Meta Learner analysis.
   */
  getFullStats(): {
    engines: Record<string, import('./types').EngineStats>;
    metaLearner: {
      predictionTotal: number;
      contextPerformance: Record<string, Record<string, { wins: number; total: number; rate: number }>>;
    };
  } {
    return {
      engines: engineRegistry.getAllStats(),
      metaLearner: {
        predictionTotal: metaLearner.predictionTotal,
        contextPerformance: metaLearner.getContextPerformance(),
      },
    };
  }
}

/** Singleton instance shared across the server process. */
export const aiCombinedEngine = new AICombinedEngine();
