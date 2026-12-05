import { ApiError, confirmCourier, protectedRequest } from './api.ts';
import type { Log } from './api.ts';
import type { Address, Basket } from './local.ts';

export type OrderView = {
  orderRef: string; warehouseId: string; packingRef: string; totalPaise: number; feePaise: number;
  state: 'reserved' | 'paid' | 'expired' | 'canceled'; status: string; expiresAt: number; ready: boolean;
  items: { productId: string; quantity: number; unitPricePaise: number }[];
  shipmentRef?: string; paymentRef: string | null;
};
export type Payment = { paymentIntentId: string; amount: number; currency: 'INR'; expiresAt: number; token: string };
export type Reservation = OrderView & { trackingToken: string; deliveryToken: string; payment?: Payment };
export type Receipt = { label: string; id: string };
export type ActiveOrder = {
  requestId: string; warehouseId: string; basket: Basket; address: Address; reviewedTotal: number; reservation?: Reservation;
  courierAccepted?: boolean; payments?: { paymentRef: string; amount: number; simulated: boolean }; receipts: Receipt[];
};

export function withReceipt(order: ActiveOrder, label: string, receipt?: string) {
  return receipt && !order.receipts.some(entry => entry.id === receipt)
    ? [...order.receipts, { label, id: receipt }] : order.receipts;
}
export async function reserve(order: ActiveOrder, log: Log) {
  const items = Object.entries(order.basket).map(([productId, quantity]) => ({ productId, quantity }));
  return protectedRequest<Reservation>('reserve', { warehouseId: order.warehouseId, items, requestId: order.requestId }, log);
}
export async function authorize(payment: Payment, log: Log) {
  return protectedRequest<{ paymentRef: string; amount: number; simulated: boolean }>('pay', {
    paymentIntentId: payment.paymentIntentId, amount: payment.amount, currency: payment.currency,
  }, log, { ref: payment.paymentIntentId, credential: payment.token, expiresAt: payment.expiresAt });
}
export async function tracking(reservation: Reservation, log: Log) {
  return (await protectedRequest<OrderView>('track', {}, log, {
    ref: reservation.orderRef, credential: reservation.trackingToken,
  })).data;
}
export async function addressCourier(reservation: Reservation, address: Address, log: Log) {
  const { data } = await protectedRequest<{
    shipmentRef: string; courierOrigin: string; handoffToken: string; expiresAt: number;
  }>('handoff', {}, log, { ref: reservation.orderRef, credential: reservation.deliveryToken });
  confirmCourier(data.courierOrigin);
  if (data.shipmentRef !== reservation.shipmentRef) throw new ApiError(0, 'unexpected_shipment');
  return protectedRequest<void>('deliver', address, log, {
    ref: data.shipmentRef, credential: data.handoffToken, expiresAt: data.expiresAt,
  });
}
export const progress = [
  ['reserved', 'Stock reserved'], ['awaiting_courier', 'Payment verified'], ['awaiting_address', 'Payment verified'],
  ['address_received', 'Destination accepted'], ['picked_up', 'Collected from warehouse'],
  ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered'],
] as const;
export function messageFor(error: unknown) {
  if (!(error instanceof ApiError)) return 'This step could not finish. Check the service and try again.';
  const messages: Record<string, string> = {
    item_unavailable: 'Stock changed. Release this attempt and review the basket again.',
    recipient_unreachable: 'You’re offline. Reconnect and choose to continue.',
    connection_lost: 'No response arrived. You can safely retry this step.',
    order_already_closed: 'The reservation closed. Start a fresh checkout.',
    payment_verification_pending: 'Payment confirmation is pending. Refresh or try again.',
    reservation_unavailable: 'The reservation expired before payment could be verified.',
    address_outside_warehouse_coverage: 'This destination is outside the selected warehouse’s delivery area.',
    invalid_payload: 'Check the fields before trying again.',
    invalid_scope: 'This authorization expired. Refresh the order before retrying.',
    invalid_or_expired_handoff: 'This delivery authorization expired. Request a new one by retrying.',
    handoff_unavailable: 'The courier handoff isn’t ready. Refresh the order and retry.',
    round_closed: 'This learning round has closed. Refresh the shared model.',
    duplicate_update: 'This round contribution has already been used.',
  };
  return messages[error.code] ?? error.code.replaceAll('_', ' ') + '.';
}
