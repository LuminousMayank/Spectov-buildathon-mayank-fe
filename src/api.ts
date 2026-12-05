import { disclosureOperations, publicEndpoints, runDisclosure } from './shared/disclosure.ts';
import type { DisclosureOperation, Recipient, Scope } from './shared/disclosure.ts';
import { disclosureTransport } from './shared/disclosure-transport.ts';
import { decideExecution, policyVersion, receiptHeader } from './shared/execution-policy.ts';
import { readLocal, writeLocal } from './storage.ts';

export const origins = {
  warehouse: import.meta.env.VITE_WAREHOUSE_ORIGIN || 'http://127.0.0.1:4191',
  courier: import.meta.env.VITE_COURIER_ORIGIN || 'http://127.0.0.1:4192',
  payment: import.meta.env.VITE_PAYMENT_ORIGIN || 'http://127.0.0.1:4193',
  learning: import.meta.env.VITE_LEARNING_ORIGIN || 'http://127.0.0.1:4195',
} satisfies Record<Recipient, string>;
const transport = disclosureTransport(origins);
export type Event = { operation: string; state: string; reason: string; recipient?: Recipient; fields?: string[];
  approved?: readonly string[]; status?: number; receipt?: string; version: number };
export type Log = (entry: Event) => void;
export const fieldsFor = (operation: DisclosureOperation) => disclosureOperations[operation].schema.keyof().options;
export function logLocal(task: 'search' | 'basket' | 'recommend' | 'extract' | 'train', log: Log, ready = true) {
  const decision = decideExecution({ task, ready });
  log({ operation: task, state: decision.action, reason: decision.reason, version: policyVersion });
  return decision.action === 'run_locally';
}
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) { super(code); this.code = code; this.status = status; }
}
async function responseJson<T>(response: Response) {
  if (!response.ok) {
    const rejection = await response.json().catch(() => ({})) as { error?: string };
    throw new ApiError(response.status, rejection.error ?? 'service_unavailable');
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}
export async function protectedRequest<T>(operation: DisclosureOperation, payload: unknown, log: Log, scope?: Scope, confirmed = true) {
  const op = disclosureOperations[operation];
  const event = { operation, recipient: op.destination, approved: fieldsFor(operation), version: policyVersion };
  const result = await runDisclosure({ operation, online: navigator.onLine, confirmed, payload, scope }, async request => {
    const fields = Object.keys(request.body);
    let response: Response;
    try {
      response = await transport.send(request);
    } catch {
      log({ ...event, fields, state: 'request_failed', reason: 'No response from recipient' });
      throw new ApiError(0, 'connection_lost');
    }
    log({ ...event, fields, state: response.ok ? 'accepted' : 'rejected', status: response.status,
      reason: op.purpose, receipt: response.headers.get(receiptHeader) ?? undefined });
    return { data: await responseJson<T>(response), receipt: response.headers.get(receiptHeader) ?? undefined };
  });
  if (result.action === 'sent') return result.result;
  log({ ...event, state: result.action, reason: result.reason });
  throw new ApiError(0, result.reason);
}
type PublicKey = 'catalog' | 'coverage' | 'recommendation_model';
export async function publicData<T extends { expiresAt: number }>(key: PublicKey, log: Log, force = false): Promise<T | undefined> {
  const cached = await readLocal<T>(key).catch(() => undefined);
  const decision = decideExecution({ task: key, online: navigator.onLine, cached: Boolean(cached),
    fresh: !force && Boolean(cached && cached.expiresAt > Date.now()) });
  if (decision.action !== 'fetch_public_data') {
    log({ operation: key, state: decision.action, reason: decision.reason, version: policyVersion });
    return cached;
  }
  try {
    const response = await transport.public(key);
    const data = await responseJson<T>(response);
    log({ operation: key, state: 'accepted', status: response.status, reason: 'Public data only',
      fields: [], recipient: publicEndpoints[key][0], version: policyVersion });
    await writeLocal(key, data).catch(() => undefined);
    return data;
  } catch {
    log({ operation: key, state: 'request_failed', reason: 'Using the saved public snapshot if available',
      recipient: publicEndpoints[key][0], version: policyVersion });
    return cached;
  }
}

export function confirmCourier(origin: string) { transport.confirmRecipient('courier', origin); }
export async function learningGrant() {
  return responseJson<{ roundId: string; modelVersion: number; token: string; expiresAt: number }>(
    await transport.public('roundGrant'));
}
export async function demoAction(recipient: 'warehouse' | 'courier', path: string, role: string, body: object) {
  if (!navigator.onLine) throw new ApiError(0, 'recipient_unreachable');
  const response = await fetch(origins[recipient] + path, { credentials: 'omit', redirect: 'error', method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${role}` },
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  return responseJson<{ status: string }>(response);
}
