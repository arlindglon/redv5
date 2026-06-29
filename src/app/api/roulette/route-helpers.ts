// =============================================================================
// Route Helpers — shared between /api/roulette and /api/spin
// =============================================================================
// Extracted from route.ts so both endpoints can use the same engine access,
// DB processing, and final prediction store update.
// =============================================================================

import { RouletteEngine } from '@/lib/roulette/engine';
import { getColor, type Color, type SpinColor } from '@/lib/roulette/types';
import * as dbService from '@/lib/roulette/db-service';
import { setFinalPrediction, type FinalPredictionRecord } from '@/lib/final-prediction-store';
import { xgboostEngine } from '@/lib/xgboost-engine';
import { initializeEngines } from '@/lib/engines/init';
import { engineRegistry } from '@/lib/engines/engine-registry';
import type { HistoryEntry } from '@/lib/roulette/engine';

// Shared engine state
let sharedEngine: RouletteEngine | null = null;
let sharedEngineLoaded = false;
let sharedEngineSpinCount = 0;
let sharedEngineSessionId: string | null = null;
let engineInitPromise: Promise<RouletteEngine> | null = null;

export async function getOrCreateEngine(sessionId: string): Promise<RouletteEngine> {
  if (sharedEngine && sharedEngineLoaded && sharedEngineSessionId === sessionId) {
    return sharedEngine;
  }
  if (sharedEngineSessionId !== sessionId) {
    sharedEngine = null;
    sharedEngineSessionId = null;
    sharedEngineLoaded = false;
    sharedEngineSpinCount = 0;
    engineInitPromise = null;
  }
  if (engineInitPromise) return engineInitPromise;

  console.log(`[RouletteAPI] building engine for session ${sessionId}`);
  engineInitPromise = (async () => {
    const engine = new RouletteEngine();
    try {
      const savedState = await dbService.loadEngineState();
      if (savedState && savedState.state && savedState.sessionId === sessionId) {
        engine.deserialize(savedState.state);
        sharedEngineSpinCount = savedState.spinCount || engine.getStats().totalSpins;
        console.log(`[RouletteAPI] Restored engine (${sharedEngineSpinCount} spins) for session ${sessionId}`);
        const allSpins = await dbService.getAllSpins().catch(() => []);
        const chronological = [...allSpins].reverse();
        if (chronological.length > sharedEngineSpinCount) {
          for (let i = sharedEngineSpinCount; i < chronological.length; i++) {
            engine.addSpin(chronological[i].number);
          }
          sharedEngineSpinCount = chronological.length;
        }
        sharedEngine = engine; sharedEngineLoaded = true; sharedEngineSessionId = sessionId;
        return engine;
      }
    } catch (e) { console.error('[RouletteAPI] loadEngineState failed:', e); }

    // Replay ALL spins across ALL sessions (cross-session learning)
    try {
      const allSpins = await dbService.getAllSpins().catch(() => []);
      if (allSpins.length > 0) {
        const chronological = [...allSpins].reverse();
        for (const spin of chronological) engine.addSpin(spin.number);
        sharedEngineSpinCount = chronological.length;
        console.log(`[RouletteAPI] Replayed ${chronological.length} spins (ALL sessions)`);
      }
    } catch (e) { console.error('[RouletteAPI] replay failed:', e); }

    initializeEngines(engine);

    sharedEngine = engine; sharedEngineLoaded = true; sharedEngineSessionId = sessionId;
    return engine;
  })();
  return engineInitPromise;
}

export function resetEngineCache() {
  sharedEngine = null; sharedEngineLoaded = false; sharedEngineSpinCount = 0;
  sharedEngineSessionId = null; engineInitPromise = null;
}

export function computeColorDistribution(engine: RouletteEngine): Record<string, number> {
  const stats = engine.getStats();
  return stats.colorDistribution;
}

const colorCode = (c: SpinColor): number => c === 'red' ? 1 : c === 'black' ? 2 : 0;

export function toDbEntry(e: HistoryEntry): dbService.PredictionHistoryEntry {
  return {
    uniqueId: e.uniqueId,
    result: e.result,
    triggerNumber: e.triggerNumber,
    totalNumber: e.totalNumber,
    isWin: e.isWin,
    explanation: e.explanation,
    system1Result: e.system1Result,
    system2Result: e.system2Result,
    system3Result: e.system3Result,
    combinedResult: e.combinedResult,
    patternType: e.patternType,
    system1Win: e.system1Win,
    system2Win: e.system2Win,
    system3Win: e.system3Win,
    combinedWin: e.combinedWin,
    predictedDozens: [colorCode(e.predictedColor)],
    actualDozen: colorCode(e.actualColor),
    confidence: 0.5,
    source: e.combinedSource,
    score: e.score,
    scoreDelta: e.scoreDelta,
    predictedColor: e.predictedColor,
    actualColor: e.actualColor,
    betAction: e.betAction,
  };
}

export function fromDbEntry(e: dbService.PredictionHistoryEntry): HistoryEntry {
  const codeToColor = (n: number): SpinColor => n === 1 ? 'red' : n === 2 ? 'black' : 'green';
  const predictedColor: Color = (e.predictedColor as Color) || (codeToColor(e.actualDozen) === 'red' ? 'black' : 'red');
  const actualColor: SpinColor = (e.actualColor as SpinColor) || codeToColor(e.actualDozen);
  return {
    uniqueId: e.uniqueId,
    result: e.result,
    triggerNumber: e.triggerNumber,
    totalNumber: e.totalNumber,
    isWin: e.isWin,
    explanation: e.explanation || '',
    system1Result: e.system1Result || 'N/A',
    system2Result: e.system2Result || 'N/A',
    system3Result: e.system3Result || 'N/A',
    combinedResult: e.combinedResult || 'wait',
    patternType: (e.patternType as HistoryEntry['patternType']) || 'wait',
    system1Win: e.system1Win ?? false,
    system2Win: e.system2Win ?? false,
    system3Win: e.system3Win ?? false,
    combinedWin: e.combinedWin ?? false,
    combinedSource: e.source || '',
    predictedColor,
    actualColor,
    score: e.score ?? 0,
    scoreDelta: e.scoreDelta ?? (e.isWin ? 1 : -1),
    betAction: (e.betAction as HistoryEntry['betAction']) ?? 'WAIT',
  };
}

export async function performBackgroundSpinProcessing(
  engine: RouletteEngine, number: number, sid: string, lastHistoryEntryId: number | null,
) {
  try {
    await dbService.saveSpin(number, 0, sid);
  } catch { /* non-critical */ }

  if (lastHistoryEntryId !== null) {
    try {
      const history = engine.getHistory();
      const entry = history.find(h => h.uniqueId === lastHistoryEntryId);
      if (entry) {
        await dbService.savePredictionHistoryEntry(toDbEntry(entry), sid);
      }
    } catch (e) { console.error('[DB] savePredictionHistoryEntry failed:', e); }
  }

  try {
    const state = engine.serialize();
    await dbService.saveEngineState(state, engine.getStats().totalSpins, sid);
  } catch (e) { console.error('[DB] saveEngineState failed:', e); }
}

export function updateFinalPredictionStore(
  engine: RouletteEngine,
  enteredNumber: number,
  sid: string,
  lastResult: 'WIN' | 'MISS' | null,
  wins: number,
  losses: number,
  streak: number,
  bestStreak: number,
): void {
  const stats = engine.getStats();
  const totalSpins = stats.totalSpins;
  const prediction = engine.getCurrentPrediction();
  const aiColor = prediction?.combined.color ?? null;

  let finalColor: 'RED' | 'BLACK' | null = null;
  let sxDecision = '—';
  let source = '';

  if (prediction && totalSpins >= 6) {
    const recentColors = engine.getRecentSpins(30).map(s => s.color).filter(c => c !== 'green') as Color[];
    const last5 = recentColors.slice(-5);
    const redCount = last5.filter(c => c === 'red').length;
    const blackCount = last5.length - redCount;
    if (last5.length >= 3) {
      if (redCount >= 3 || blackCount >= 3) {
        sxDecision = 'BET WIN';
        finalColor = (aiColor ?? 'red') === 'red' ? 'RED' : 'BLACK';
        source = 'AI + SX:BET WIN';
      } else {
        sxDecision = 'BET MISS';
        finalColor = (aiColor === 'red' ? 'black' : 'red') === 'red' ? 'RED' : 'BLACK';
        source = 'AI↔ + SX:BET MISS';
      }
    } else {
      sxDecision = 'WAIT';
      finalColor = (aiColor ?? 'red') === 'red' ? 'RED' : 'BLACK';
      source = 'AI only (SX warming up)';
    }
  }

  const record: FinalPredictionRecord = {
    serialNumber: totalSpins,
    spinNumber: enteredNumber,
    finalPrediction: finalColor,
    aiCombined: aiColor ? (aiColor === 'red' ? 'RED' : 'BLACK') : null,
    sxDecision,
    source,
    timestamp: new Date().toISOString(),
    wins,
    losses,
    streak,
    bestStreak,
    lastResult,
    sessionId: sid,
  };
  setFinalPrediction(record);
}
