import type { Product } from '../fixtures/catalog.ts';
import { freshPreferences, recommend } from './local.ts';
import type { Preferences } from './local.ts';

export function shopRecommendations(products: Product[], profile: Preferences, shared: number[], stock: Record<string, number>) {
  return recommend(products, profile.enabled ? profile : freshPreferences(),
    profile.enabled && profile.learning ? shared : [], stock);
}
