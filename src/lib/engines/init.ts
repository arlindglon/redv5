// =============================================================================
// Engine Initialization — Register All Engines
// =============================================================================
// This file registers all engines with the EngineRegistry.
// It's imported once at server startup (from the roulette route).
//
// To add a new engine:
//   1. Create a class implementing IEngine
//   2. Import it here
//   3. Call engineRegistry.register(new MyEngine())
//   4. Done — AI Combined Engine will automatically include it
// =============================================================================

import { engineRegistry } from './engine-registry';
import { RouletteEngineAdapter } from './roulette-engine-adapter';
import { XGBoostEngineAdapter } from './xgboost-engine-adapter';
import { PatternEngine } from './pattern-engine';
import type { RouletteEngine as RE } from '../roulette/engine';

let initialized = false;

/**
 * Initialize all engines. Safe to call multiple times — only registers once.
 * @param rouletteEngine - The shared RouletteEngine instance from the route
 */
export function initializeEngines(rouletteEngine: RE): void {
  if (initialized) return;
  initialized = true;

  // Register all engines
  engineRegistry.register(new RouletteEngineAdapter(rouletteEngine));
  engineRegistry.register(new XGBoostEngineAdapter());
  engineRegistry.register(new PatternEngine());

  console.log(`[Engines] Initialized ${engineRegistry.count} engines: ${engineRegistry.getIds().join(', ')}`);
}

/** Check if engines are initialized. */
export function isInitialized(): boolean {
  return initialized;
}
