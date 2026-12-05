import assert from 'node:assert/strict';
import test from 'node:test';
import { products, feePaise } from '../fixtures/catalog.ts';
import { areas, warehouses } from '../fixtures/coverage.ts';
import { distanceKm, eligibleWarehouses, exampleNote, extractDelivery, freshPreferences,
  indexProducts, localExamples, optimizeBasket, recommend, searchProducts, train } from '../src/local.ts';
import { dimensions, maxUpdateNorm } from '../src/shared/learning-contract.ts';
import { decideExecution } from '../src/shared/execution-policy.ts';

const stock = Object.fromEntries(products.map(product => [product.id, 10]));
const catalog = { products, feePaise, stock: { 'WH-02': stock }, expiresAt: 0 };

test('search tokenizes brand, category and ingredients, and tolerates a typo', () => {
  const index = indexProducts(products);
  assert.deepEqual(searchProducts(index, 'pregnacy').map(item => item.id), ['pregnancy-test']);
  assert.deepEqual(searchProducts(index, 'little meadow milk').map(item => item.id), ['milk', 'butter']);
  assert.deepEqual(searchProducts(index, '', { category: 'snacks', ingredient: 'potato', maxPaise: 5000 }).map(item => item.id), ['classic-chips']);
});

test('warehouse eligibility checks PIN and Haversine radius', () => {
  const coverage = { version: 'test', warehouses, areas, expiresAt: 0 };
  assert.equal(eligibleWarehouses(coverage, areas[0])[0].id, 'WH-02');
  assert.ok(distanceKm(areas[0], areas[1]) > 4);
  assert.deepEqual(eligibleWarehouses(coverage, { ...areas[0], lat: 0, lng: 0 }), []);
  assert.deepEqual(eligibleWarehouses(coverage, { ...areas[0], pin: '110001' }), []);
});

test('budget optimizer keeps portions, respects stock, and leaves sensitive items alone', () => {
  const cart = { 'ridge-chips': 2, 'period-pads': 1 };
  const result = optimizeBasket(cart, catalog, stock, 25000, []);
  assert.deepEqual(result?.feasible?.basket, { 'classic-chips': 2, 'period-pads': 1 });
  assert.equal(result?.feasible?.total, 24600);
  assert.equal(optimizeBasket(cart, catalog, { ...stock, 'classic-chips': 1 }, 25000, [])?.feasible, undefined);
  assert.equal(optimizeBasket(cart, catalog, stock, 25000, [], false)?.feasible, undefined);
});

test('delivery extraction classifies contact data without keeping values and flags ambiguous PINs', () => {
  const proposed = extractDelivery(exampleNote);
  assert.deepEqual(proposed.details, { addressLine: '42 Fictional Lantern Lane', city: 'Demo City', pin: '560034' });
  assert.ok(proposed.hasEmail && proposed.hasPhone);
  assert.ok(!JSON.stringify(proposed).includes('shopper@example.com'));
  assert.equal(extractDelivery(exampleNote + ' Or use 560095.').details.pin, '');
});

test('local recommendations respond to preference without showing sensitive items', () => {
  const base = freshPreferences();
  assert.equal(recommend(products, base, [], stock)[0].category, 'produce');
  const profile = { ...base, enabled: true, affinity: { drinks: 5, care: 500 } };
  assert.equal(recommend(products, profile, [], stock)[0].category, 'drinks');
  assert.ok(recommend(products, profile, [], stock).every(product => !product.sensitive));
  assert.deepEqual(localExamples(profile), [3, 3, 3, 3, 3]);
});

test('browser trainer improves held-out synthetic cross entropy using bounded updates', () => {
  const base = Array<number>(dimensions).fill(0);
  const views = [[0,0,0,0,2], [0,0,3,0,0,0]];
  const deltas = views.map(samples => train(base, samples));
  assert.ok(deltas.every(delta => Math.hypot(...delta) <= maxUpdateNorm + 1e-6));
  assert.notDeepEqual(deltas[0], deltas[1]);
  const merged = base.map((_, index) => (deltas[0][index] + deltas[1][index]) / 2);
  const heldOut = [0, 0, 0, 0, 2, 3];
  const loss = (weights: number[]) => heldOut.reduce((sum, truth) => sum + Math.log(
    weights.map(value => Math.exp(value)).reduce((total, value) => total + value, 0)) - weights[truth], 0) / heldOut.length;
  assert.ok(loss(merged) < loss(base));
});

test('execution policy runs cached offline tasks and never dispatches protected actions offline', () => {
  assert.equal(decideExecution({ task: 'catalog', online: false, cached: true, fresh: false }).action, 'run_locally');
  assert.equal(decideExecution({ task: 'reserve', online: false, confirmed: true, authorized: true }).action, 'wait');
  assert.equal(decideExecution({ task: 'deliver', online: true, confirmed: false, authorized: true }).action, 'review');
  assert.equal(decideExecution({ task: 'pay', online: true, confirmed: true, authorized: false }).action, 'blocked');
});
