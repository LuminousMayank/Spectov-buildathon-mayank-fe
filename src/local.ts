import type { Category, Product } from '../fixtures/catalog.ts';
import type { areas, warehouses } from '../fixtures/coverage.ts';
import { addressInput } from './shared/contracts.ts';
import { dimensions, maxUpdateNorm } from './shared/learning-contract.ts';

export type Catalog = { products: Product[]; feePaise: number; stock: Record<string, Record<string, number>>; expiresAt: number };
export type Coverage = { version: string; areas: typeof areas; warehouses: typeof warehouses; expiresAt: number };
export type Area = Coverage['areas'][number];
export type Basket = Record<string, number>;
export type Preferences = { enabled: boolean; retainedOrders: boolean; history: string[]; affinity: Partial<Record<Category, number>>; favorites: Category[]; exclude: Category[]; learning: boolean };
export const freshPreferences = (): Preferences => ({ enabled: false, retainedOrders: false, history: [], affinity: {},
  favorites: [], exclude: ['care', 'wellness'], learning: false });
export const exampleNote = 'Deliver to 42 Fictional Lantern Lane, Demo City, 560034. Call 00000 00000 or email shopper@example.com if needed.';
export const emptyAddress = { addressLine: '', city: '', pin: '' };
export type Address = typeof emptyAddress;

function tokenize(value: string): string[] {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];
}

function withinOne(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 1 || left.length < 4) return false;
  let i = 0;
  let j = 0;
  let errors = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) { i++; j++; continue; }
    if (++errors > 1) return false;
    if (left.length >= right.length) i++;
    if (right.length >= left.length) j++;
  }
  return errors + left.length - i + right.length - j <= 1;
}

export function indexProducts(products: Product[]) {
  return products.map(product => ({
    product, title: tokenize(product.name), other: tokenize([product.brand, product.category, ...product.tags].join(' ')),
  }));
}
export function searchProducts(index: ReturnType<typeof indexProducts>, input: string,
  filter: { category?: Category; ingredient?: string; maxPaise?: number } = {}) {
  const terms = tokenize(input);
  const ingredient = filter.ingredient?.trim().toLowerCase();
  return index.flatMap(({ product, title, other }) => {
    if ((filter.category && product.category !== filter.category)
      || (ingredient && !product.tags.some(tag => tag.includes(ingredient)))
      || (filter.maxPaise !== undefined && product.pricePaise > filter.maxPaise)) return [];
    const matches = terms.map(term => {
      if (title.includes(term)) return 6;
      if (title.some(word => word.startsWith(term))) return 4;
      if (other.includes(term)) return 3;
      if ([...title, ...other].some(word => word.startsWith(term) || withinOne(term, word))) return 1;
      return 0;
    });
    return matches.includes(0) ? [] : [{ product, relevance: matches.reduce<number>((sum, match) => sum + match, 0) }];
  }).sort((a, b) => b.relevance - a.relevance).map(entry => entry.product);
}

export function distanceKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const radians = (degree: number) => degree * Math.PI / 180;
  const distance = Math.sin(radians(to.lat - from.lat) / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(radians(to.lng - from.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, distance)));
}
export function eligibleWarehouses(coverage: Coverage, area: Area) {
  return coverage.warehouses.map(hub => ({ ...hub, distance: distanceKm(area, hub) }))
    .filter(hub => hub.distance <= hub.radius && hub.pins.includes(area.pin)).sort((a, b) => a.distance - b.distance);
}

export function extractDelivery(note: string) {
  const emails = note.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) ?? [];
  const phones = note.match(/(?:\+?\d[ ()+-]*)?\b\d{5}[ -]?\d{5}\b/g) ?? [];
  const cleaned = [...emails, ...phones].reduce((value, contact) => value.replaceAll(contact, ' '), note);
  const pins = [...new Set(cleaned.match(/\b[1-9]\d{5}\b/g) ?? [])];
  const parts = [...cleaned.matchAll(/(?:^|\n)\s*(?:deliver to|ship to|address:)?\s*(?<address>[^,\n]+),\s*(?<city>[\p{L}\p{M} .'-]+),\s*(?<pin>[1-9]\d{5})\b/giu)];
  const parsed = parts.length === 1 && pins.length === 1 ? addressInput.safeParse({
    addressLine: parts[0].groups?.address, city: parts[0].groups?.city, pin: parts[0].groups?.pin,
  }) : undefined;
  return { pins, hasEmail: emails.length > 0, hasPhone: phones.length > 0,
    details: parsed?.success ? parsed.data : { ...emptyAddress, pin: pins.length === 1 ? pins[0] : '' } };
}

export function totalFor(basket: Basket, catalog: Catalog) {
  if (!Object.keys(basket).length) return 0;
  return catalog.products.reduce((sum, product) => sum + (basket[product.id] ?? 0) * product.pricePaise, catalog.feePaise);
}

export function optimizeBasket(input: Basket, catalog: Catalog, available: Record<string, number>,
  budget: number, favorites: Category[], substitutionsAllowed = true) {
  const stock = (key: string) => available[key] ?? 0;
  const picked = Object.entries(input).flatMap(([key, quantity]) => {
    const product = catalog.products.find(item => item.id === key);
    if (!product) return [];
    const alternatives = catalog.products.filter(candidate => substitutionsAllowed && !product.sensitive
      && !['care', 'wellness'].includes(product.category) && candidate.id !== key && candidate.group === product.group
      && candidate.units === product.units && candidate.measure === product.measure
      && [...candidate.tags].sort().join() === [...product.tags].sort().join())
      .sort((a, b) => a.pricePaise - b.pricePaise).slice(0, 2);
    return [{ quantity, candidates: [product, ...alternatives] }];
  });
  if (!picked.length || picked.length !== Object.keys(input).length || picked.length > 10) return undefined;
  type Candidate = { basket: Basket; total: number; changes: number; preference: number };
  const results: Candidate[] = [];
  function visit(index: number, basket: Basket, total: number, changes: number, preference: number) {
    if (index === picked.length) { results.push({ basket, total, changes, preference }); return; }
    const line = picked[index];
    for (const [position, product] of line.candidates.entries()) {
      const quantity = (basket[product.id] ?? 0) + line.quantity;
      if (quantity > Math.min(stock(product.id), 20)) continue;
      visit(index + 1, { ...basket, [product.id]: quantity }, total + product.pricePaise * line.quantity,
        changes + (position ? 1 : 0), preference + (favorites.includes(product.category) ? 1 : 0));
    }
  }
  visit(0, {}, catalog.feePaise, 0, 0);
  const feasible = results.filter(item => item.total <= budget)
    .sort((a, b) => a.changes - b.changes || b.preference - a.preference || a.total - b.total)[0];
  const cheapest = results.sort((a, b) => a.total - b.total)[0];
  return { feasible, cheapest };
}

const learningCategories: Category[][] = [['produce'], ['dairy'], ['grocery', 'snacks'], ['drinks'], ['home'], ['gifts']];
function feature(category: Category) { return learningCategories.findIndex(group => group.includes(category)); }
export function allowedPreference(product: Product, profile: Preferences) {
  return !product.sensitive && !['care', 'wellness'].includes(product.category) && !profile.exclude.includes(product.category);
}
export function recommend(products: Product[], profile: Preferences, shared: number[], stock: Record<string, number>) {
  return products.filter(product => allowedPreference(product, profile) && (stock[product.id] ?? 0) > 0)
    .map((product, index) => ({ product, score: (profile.enabled
      ? (profile.affinity[product.category] ?? 0) + (profile.favorites.includes(product.category) ? 4 : 0) : 0)
      + Math.abs(shared[feature(product.category)] ?? 0) * Math.sign(shared[feature(product.category)] ?? 0) - index / 100 }))
    .sort((a, b) => b.score - a.score).map(item => item.product);
}

export function train(weights: number[], examples: number[]) {
  const next = [...weights];
  for (let epoch = 0; epoch < 4; epoch++) {
    for (const favorite of examples) {
      if (!Number.isInteger(favorite) || favorite < 0 || favorite >= dimensions) continue;
      const probabilities = next.map(value => Math.exp(value - Math.max(...next)));
      const denominator = probabilities.reduce((sum, value) => sum + value, 0);
      for (let index = 0; index < dimensions; index++) {
        next[index] += 0.12 * ((favorite === index ? 1 : 0) - probabilities[index] / denominator);
      }
    }
  }
  const change = next.map((weight, index) => weight - weights[index]);
  const norm = Math.hypot(...change);
  return change.map(value => value * (norm > maxUpdateNorm ? maxUpdateNorm / norm : 1));
}

export function localExamples(profile: Preferences) {
  return learningCategories.flatMap((group, index) => {
    const count = group.filter(category => !profile.exclude.includes(category))
      .reduce((sum, category) => sum + (profile.affinity[category] ?? 0) + (profile.favorites.includes(category) ? 2 : 0), 0);
    return Array<number>(Math.min(12, Math.floor(count))).fill(index);
  });
}
