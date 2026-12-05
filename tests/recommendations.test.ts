import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../fixtures/catalog.ts';
import { freshPreferences, localExamples, train } from '../src/local.ts';
import { maxUpdateNorm } from '../src/shared/learning-contract.ts';
import { shopRecommendations } from '../src/recommendations.ts';

const stock = Object.fromEntries(products.map(product => [product.id, 10]));
const ids = (profile = freshPreferences(), shared: number[] = []) =>
  shopRecommendations(products, profile, shared, stock).map(product => product.id);

test('shop suggestions use actual local preferences; shared weights require a separate opt-in', () => {
  const profile = { ...freshPreferences(), enabled: true, favorites: ['drinks' as const] };
  assert.equal(shopRecommendations(products, profile, [], stock)[0].category, 'drinks');
  const weights = [0, 0, 0, 0, 2, 0];
  assert.deepEqual(ids(profile, weights), ids(profile));
  const sharedPicks = ids({ ...profile, learning: true }, weights);
  assert.ok(sharedPicks.indexOf('surface-spray') < sharedPicks.indexOf('bananas'));
});

test('private shopping ignores residual preferences, exclusions, and cached shared weights after opt-out', () => {
  const optedOut = { ...freshPreferences(), enabled: false, learning: true, favorites: ['drinks' as const],
    affinity: { gifts: 100 }, exclude: ['produce' as const] };
  assert.deepEqual(ids(optedOut, [0, 0, 0, 2, 0, 0]), ids());
  assert.equal(freshPreferences().learning, false);
});

test('resetting the local profile restores generic suggestions and produces no training examples', () => {
  const before = { ...freshPreferences(), enabled: true, favorites: ['drinks' as const], affinity: { gifts: 30 }, history: ['juice'] };
  assert.notDeepEqual(ids(before), ids());
  const reset = freshPreferences();
  assert.deepEqual(localExamples(reset), []);
  assert.deepEqual(ids(reset, [0, 0, 0, 2, 0, 0]), ids());
});

test('cached catalog and preferences produce suggestions and real bounded contributions without a network', () => {
  const profile = { ...freshPreferences(), enabled: true, learning: true, favorites: ['drinks' as const] };
  const weights = Array<number>(6).fill(0);
  const offlinePicks = shopRecommendations(products, profile, weights, stock);
  assert.equal(offlinePicks[0].category, 'drinks');
  const update = train(weights, localExamples(profile));
  assert.ok(update.some(value => value !== 0));
  assert.ok(Math.hypot(...update) <= maxUpdateNorm + 1e-6);
  assert.deepEqual(shopRecommendations(products, profile, weights, stock), offlinePicks);
});

test('sensitive purchases and personal-care affinity never enter storefront recommendations or learning', () => {
  const profile = { ...freshPreferences(), enabled: true, learning: true, affinity: { care: 999, wellness: 999 } };
  assert.deepEqual(localExamples(profile), []);
  const picks = shopRecommendations(products, profile, [2, 2, 2, 2, 2, 2], stock);
  assert.ok(picks.every(product => !product.sensitive && !['care', 'wellness'].includes(product.category)));
});
