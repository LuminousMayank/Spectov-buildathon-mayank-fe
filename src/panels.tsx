import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Product } from '../fixtures/catalog.ts';
import type { Event } from './api.ts';
import { fieldsFor, origins } from './api.ts';
import type { ActiveOrder } from './checkout.ts';
import { progress } from './checkout.ts';
import { dataRules } from './shared/execution-policy.ts';
import type { Address, Area, Basket, Catalog, Coverage, Preferences } from './local.ts';
import { distanceKm, eligibleWarehouses, exampleNote, extractDelivery, optimizeBasket, totalFor } from './local.ts';
import { Heading, Icon, money, ProductImage, Quantity } from './ui.tsx';

export function BasketPanel({ basket, catalog, stock, preferences, change, logOptimize, apply, next }: {
  basket: Basket; catalog: Catalog; stock: Record<string, number>; preferences: Preferences;
  change: (product: Product, quantity: number) => void; logOptimize: () => boolean; apply: (basket: Basket) => void; next: () => void;
}) {
  const [budget, setBudget] = useState('500');
  const [noSubstitution, setNoSubstitution] = useState(false);
  const [proposal, setProposal] = useState<ReturnType<typeof optimizeBasket>>();
  const [ran, setRan] = useState(false);
  const total = totalFor(basket, catalog);
  const lines = catalog.products.filter(product => basket[product.id]);
  function optimize(event: FormEvent) {
    event.preventDefault();
    if (!logOptimize()) return;
    setProposal(optimizeBasket(basket, catalog, stock, Math.round(Number(budget) * 100), preferences.favorites, !noSubstitution));
    setRan(true);
  }
  if (!lines.length) return <div className="empty"><Icon name="bag" size={38}/><h2>Your basket is empty</h2><p>Add something from the shop to get started.</p></div>;
  return <div className="stack">
    <div className="card basket-list">{lines.map(product => <div className="basket-line" key={product.id}>
      <ProductImage image={product.image}/><div><strong>{product.name}</strong><small>{product.size} · {money(product.pricePaise)} each</small></div>
      <Quantity count={basket[product.id]} limit={Math.min(stock[product.id] ?? 0, 20)}
        change={value => { setRan(false); change(product, value); }} label={product.name}/>
    </div>)}</div>
    <details className="card budget"><summary>Shopping on a budget?</summary>
    <form className="stack" onSubmit={optimize}>
      <p>Find suitable alternatives within your budget.</p>
      <div className="inline"><label>Budget in ₹<input type="number" min="1" max="99999" required value={budget}
        onChange={event => { setBudget(event.target.value); setRan(false); }}/></label><button className="secondary">Find savings</button></div>
      <label className="check"><input type="checkbox" checked={noSubstitution} onChange={event => {
        setNoSubstitution(event.target.checked); setRan(false);
      }}/> Keep my exact products</label>
      {ran && <div className="notice" role="status">{proposal?.feasible ? <>
        <strong>{proposal.feasible.changes ? `${money(total - proposal.feasible.total)} less with equivalent packs` : 'Your current basket fits'}</strong>
        {proposal.feasible.changes > 0 && <>
          <ul>{catalog.products.filter(product => proposal.feasible?.basket[product.id] && proposal.feasible.basket[product.id] !== basket[product.id])
            .map(product => <li key={product.id}>{product.name} · {proposal.feasible?.basket[product.id]} × {money(product.pricePaise)}</li>)}</ul>
          <button className="secondary" type="button" onClick={() => {
            if (proposal.feasible) apply(proposal.feasible.basket);
            setRan(false);
          }}>Use this basket</button></>}
      </> : proposal?.cheapest ? `The lowest total with these quantities is ${money(proposal.cheapest.total)}.` :
        'No available basket meets these product and quantity choices.'}</div>}
    </form></details>
    <div className="card totals">
      <div><span>Items</span><strong>{money(total - catalog.feePaise)}</strong></div>
      <div><span>Delivery fee</span><strong>{money(catalog.feePaise)}</strong></div>
      <div className="total"><span>Estimated total</span><strong>{money(total)}</strong></div>
      <button className="primary wide" onClick={next}>Continue to delivery</button>
    </div>
  </div>;
}

export function AddressPanel({ coverage, address, area, updateAddress, select, online, onExtract, review }: {
  coverage: Coverage | undefined; address: Address; area: Area | undefined; updateAddress: (value: Address) => void;
  select: (area: Area) => void; online: boolean; onExtract: () => void; review: () => void;
}) {
  const [note, setNote] = useState('');
  const [extraction, setExtraction] = useState<ReturnType<typeof extractDelivery>>();
  const [location, setLocation] = useState('');
  const destination = coverage?.areas.find(item => item.pin === address.pin);
  const availability = !/^[1-9]\d{5}$/.test(address.pin) ? 'Enter a six-digit PIN to check delivery.'
    : !coverage ? (online ? 'Delivery areas are currently unavailable.' : 'Connect to check delivery for this PIN.')
      : destination && eligibleWarehouses(coverage, destination).length ? `Delivery available in ${destination.name}.`
        : 'Delivery is not available for this PIN.';
  function parse() {
    const result = extractDelivery(note);
    setExtraction(result);
    updateAddress(result.details);
    setNote('');
    onExtract();
  }
  return <div className="stack">
    <section className="card stack">
      <Heading title="Delivery area"/>
      <label>Area <select value={area?.pin ?? ''} onChange={event => {
        const selected = coverage?.areas.find(item => item.pin === event.target.value);
        if (selected) { select(selected); updateAddress({ ...address, pin: selected.pin }); }
      }}><option value="">Choose a delivery area</option>{coverage?.areas.map(item => <option value={item.pin} key={item.pin}>{item.name} · {item.pin}</option>)}</select></label>
      <button className="secondary" onClick={() => {
        if (!coverage || !navigator.geolocation) { setLocation('Location is unavailable. Choose an area manually.'); return; }
        setLocation('Waiting for permission…');
        navigator.geolocation.getCurrentPosition(position => {
            const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
            const nearest = [...coverage.areas].sort((a, b) => distanceKm(coords, a) - distanceKm(coords, b))[0];
            setLocation(nearest && distanceKm(coords, nearest) <= 6 ? `Nearest listed area is ${nearest.name}. Confirm it above.`:
              'This device is outside the fictional delivery areas. Pick a fictional area to try the demo.');
        }, () => setLocation('Location access is unavailable. Choose an area manually.'), { timeout: 5000 });
      }}>Use my location to suggest an area</button>{location && <small role="status">{location}</small>}
    </section>
    <section className="card stack">
      <Heading title="Delivery address" subtitle="Use a sample address for this demo."/>
      <details className="disclosure"><summary>Extract an address from a note</summary>
        <label>Delivery note<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={1800}
          placeholder="Paste a note to extract street, city and PIN…"/></label>
        <div className="actions"><button className="secondary" type="button" onClick={() => setNote(exampleNote)}>Use fictional note</button>
          <button className="secondary" disabled={!note.trim()} onClick={parse}>Extract on this device</button></div>
        {extraction && <p className="notice">{extraction.pins.length !== 1 ? 'Confirm one PIN in the fields below. ' : 'Review the proposed address. '}
          {extraction.hasEmail || extraction.hasPhone ? 'Phone and email were left out.' : ''}</p>}
      </details>
      <label>Street address <input value={address.addressLine} maxLength={180} onChange={e => updateAddress({ ...address, addressLine: e.target.value })}
        placeholder="42 Fictional Lantern Lane" /></label>
      <div className="fields"><label>City <input value={address.city} onChange={e => updateAddress({ ...address, city: e.target.value })} placeholder="Demo City"/></label>
        <label>PIN code <input value={address.pin} inputMode="numeric" maxLength={6} onChange={e => updateAddress({ ...address, pin: e.target.value })} placeholder="560034"/></label></div>
      <p className="delivery-availability" role="status">{availability}</p>
      <button className="primary wide" onClick={review}>Review what’s shared</button>
    </section>
  </div>;
}

const localOnlyLabels = Object.entries({
  deliveryNote: 'Original delivery note', search: 'Private searches', email: 'Email', phone: 'Phone',
  preferences: 'Shopping preferences', budget: 'Private budget', coordinates: 'Device location',
} satisfies Partial<Record<keyof typeof dataRules, string>>).filter(([key]) =>
  dataRules[key as keyof typeof dataRules] === 'local_only').map(([, label]) => label);

function FieldNames({ items }: { items: readonly string[] }) {
  return <details className="contract-fields"><summary>Fields shared</summary><code>{items.join(' · ')}</code></details>;
}
export function ReviewPanel({ order, catalog, hub, busy, online, confirm, edit }: {
  order: ActiveOrder; catalog: Catalog; hub?: Coverage['warehouses'][number];
  busy: boolean; online: boolean; confirm: () => void; edit: () => void;
}) {
  return <div className="stack">
    <Heading title="Only share what's needed." subtitle="Each service receives the information required to complete its part of your order."/>
    <div className="review-grid">
      <section className="card review"><Icon name="box"/><h3>Warehouse</h3><strong>What to pack</strong><p>{hub?.name ?? order.warehouseId} dispatch hub</p>
        <ul>{Object.entries(order.basket).map(([id, quantity]) => <li key={id}>{quantity} × {catalog.products.find(item => item.id === id)?.name ?? id}</li>)}</ul>
        <p>A packing reference is created by the warehouse.</p><FieldNames items={fieldsFor('reserve')}/></section>
      <section className="card review"><Icon name="pin"/><h3>Delivery partner</h3><strong>Where to deliver</strong><p>{order.address.addressLine}<br/>{order.address.city} {order.address.pin}</p>
        <p>{hub?.pickup ?? order.warehouseId} and a shipment reference.</p><FieldNames items={fieldsFor('deliver')}/></section>
      <section className="card review"><Icon name="card"/><h3>Payment provider</h3><strong>What to authorize</strong><p>Estimated {money(order.reviewedTotal)} in INR</p>
        <p>Payment uses a short-lived intent. This demonstration moves no money.</p><FieldNames items={fieldsFor('pay')}/></section>
    </div>
    <div className="notice stays-with-you"><div><strong>Stays with you</strong><p>{localOnlyLabels.join(' · ')}</p></div></div>
    <div className="actions"><button className="secondary" disabled={busy} onClick={edit}>Edit delivery</button>
      <button className="primary" disabled={busy || !online} onClick={confirm}>{busy ? 'Reserving…' : 'Continue with order'}</button></div>
  </div>;
}

const paymentMethods = [
  { id: 'upi', label: 'UPI', detail: 'Scan a QR code' },
  { id: 'card', label: 'Credit or debit card', detail: 'Use a demo card' },
  { id: 'bank', label: 'Net banking', detail: 'Use a demo bank' },
] as const;

function PaymentOptions({ total, disabled, busy, confirm }: {
  total: number; disabled: boolean; busy: boolean; confirm: () => void;
}) {
  const [method, setMethod] = useState<(typeof paymentMethods)[number]['id']>();
  return <>
    <fieldset className="payment-methods" disabled={disabled}>
      <legend>Choose a payment method</legend>
      {paymentMethods.map(({ id, label, detail }) => <label key={id} className="payment-method">
        <input type="radio" name="payment-method" value={id} checked={method === id} onChange={() => setMethod(id)}/>
        <span><strong>{label}</strong><small>{detail}</small></span>
      </label>)}
    </fieldset>
    {method === 'upi' && <section className="payment-preview" aria-labelledby="upi-instructions">
      <img src="/demo-upi-qr.png" width="144" height="144" alt="Scannable DataShadow demo QR code"/>
      <div><h3 id="upi-instructions">Scan the demo QR code</h3>
        <p>Scan with your phone camera, then choose Confirm payment below to simulate authorization.</p>
        <strong>{money(total)}</strong>
      </div>
    </section>}
    {method === 'card' && <p className="notice">Demo card ending in 4242 · {money(total)}. No card details are needed.</p>}
    {method === 'bank' && <p className="notice">Demo bank account · {money(total)}. No bank sign-in is needed.</p>}
    <button type="button" className="primary wide" disabled={disabled || !method} onClick={confirm}>
      {busy ? 'Confirming payment…' : `Confirm payment · ${money(total)}`}
    </button>
  </>;
}

export function OrderPanel({ order, catalog, busy, online, startPayment, submitDelivery, refresh, cancel, advance, shop }: {
  order: ActiveOrder; catalog: Catalog; busy: boolean; online: boolean; startPayment: () => void;
  submitDelivery: () => void; refresh: () => void; cancel: () => void; shop: () => void; advance: (token: string) => void;
}) {
  const [role, setRole] = useState('');
  const current = order.reservation!;
  const delivered = current.status === 'delivered';
  const addressComplete = order.courierAccepted || ['address_received', 'picked_up', 'out_for_delivery', 'delivered'].includes(current.status);
  const status = current.ready && current.status === 'address_received' ? 'Packed' : progress.find(([key]) => key === current.status)?.[1] ?? current.status;
  const stages = ['Order confirmed', 'Payment verified', 'Preparing order', 'Packed', 'Out for delivery', 'Delivered'];
  const step = delivered ? 5 : current.status === 'out_for_delivery' ? 4 : current.ready ? 3 : addressComplete ? 2 : current.state === 'paid' ? 1 : 0;
  return <div className="stack">
    <div className="order-hero card"><span className="badge"><Icon name={delivered ? 'check' : 'box'} size={16}/> {status}</span>
      <h2>{delivered ? 'Delivered.' : current.state === 'reserved' ? 'Order confirmed' : current.state === 'paid' ? 'Your order is in progress' : 'This reservation is closed'}</h2>
      <p>Order {current.orderRef.slice(0, 8).toUpperCase()} · Fictional fulfilment</p>
      {addressComplete && !delivered && <p role="status">The demo runs automatically in about 40 seconds after the courier accepts the address.</p>}
      {delivered && <p role="status">Your order was completed with only the information each service needed. Your delivery address has been removed from this order view.</p>}
      {['reserved', 'paid'].includes(current.state) && <ol className="timeline">{stages.map((stage, index) => <li key={stage} className={index <= step ? 'done' : ''}>
        <span>{index <= step ? <Icon name="check" size={15}/> : index + 1}</span>{stage}</li>)}</ol>}
    </div>
    <div className="order-grid" id="order-summary"><section className="card"><h3>Basket</h3><ul className="plain-list">{current.items.map(line => <li key={line.productId}>
      {line.quantity} × {catalog.products.find(product => product.id === line.productId)?.name ?? line.productId}
      <strong>{money(line.quantity * line.unitPricePaise)}</strong></li>)}</ul>
      <div className="plain-list"><div>Delivery <strong>{money(current.feePaise)}</strong></div><div>Total <strong>{money(current.totalPaise)}</strong></div></div>
    </section>
    <section className="card"><h3>Delivery</h3><p>{order.address.addressLine ? <>{order.address.addressLine}<br/>{order.address.city} {order.address.pin}</>
      : 'Destination removed from this order view.'}</p><h3>Payment</h3>
      <p>{current.paymentRef ? 'Verified simulated payment' : 'Awaiting simulated payment'}</p></section></div>
    {current.state === 'reserved' && <div className="card stack"><Heading title="Simulated payment" subtitle="No money moves. The payment service receives the amount and signed authorization details."/>
      {current.totalPaise !== order.reviewedTotal && <p className="notice">The warehouse confirmed a new total. Review it above before authorizing.</p>}
      <PaymentOptions key={current.orderRef} total={current.totalPaise} disabled={!online || busy || !current.payment} busy={busy} confirm={startPayment}/>
      <button className="text-button" disabled={!online || busy} onClick={cancel}>Cancel reservation</button>
    </div>}
    {current.state === 'paid' && !addressComplete && <div className="card stack"><p>Confirm the address shown above to send it directly to the courier.</p>
      <button className="primary wide" disabled={!online || busy} onClick={submitDelivery}>Authorize delivery address</button></div>}
    <div className="actions">{delivered ? <><button className="primary" onClick={shop}>Continue shopping</button>
      <a className="secondary" href="#order-summary" onClick={event => { event.preventDefault(); document.getElementById('order-summary')?.scrollIntoView(); }}>View order</a></>
      : <button className="secondary" disabled={!online || busy} onClick={refresh}>Refresh progress</button>}
      {['expired', 'canceled'].includes(current.state) && <button className="secondary" onClick={cancel}>Return to basket</button>}</div>
    {addressComplete && !delivered && <details className="card"><summary>Fictional fulfilment controls</summary>
      <p>These actions require the local demo role key.</p><label>Demo role key<input type="password" value={role} onChange={event => setRole(event.target.value)} autoComplete="off"/></label>
      <button className="secondary spaced" disabled={!online || busy || !role} onClick={() => advance(role)}>
        {!current.ready ? 'Mark packed' : current.status === 'address_received' ? 'Mark collected' : current.status === 'picked_up' ? 'Set out for delivery' : 'Complete fictional delivery'}
      </button>
    </details>}
    <details className="card"><summary>See what was shared</summary>{order.receipts.length ? <ul className="receipt-list">
      {order.receipts.map(receipt => <li key={receipt.id}><strong>{receipt.label}</strong><code>{receipt.id}</code></li>)}
    </ul> : <p>No receipt for this step.</p>}</details>
  </div>;
}

export function PrivacyInspector({ events, online, cache, children }: { events: Event[]; online: boolean; cache: string; children?: ReactNode }) {
  return <details className="inspector advanced-inspector"><summary><span><Icon name="shield" size={19}/> Advanced privacy inspector<small>See how DataShadow processes information and communicates with services.</small></span><Icon name="chevron" size={18}/></summary>
    <div className="inspector-content">{children}
    <h3>Operation log</h3>
    <p>Recorded DataShadow operations. Use the browser Network panel to inspect traffic independently.</p>
    <div className="badge">{online ? 'Browser online' : 'Browser offline'} · {cache}</div>
    {!events.length ? <p>No operations yet.</p> : <ol className="event-list">{events.map((event, index) => <li key={index}>
      <div><strong>{event.operation.replaceAll('_', ' ')}</strong><span>{event.state.replaceAll('_', ' ')} {event.status ?? ''}</span></div>
      <small>{event.reason.replaceAll('_', ' ')} · policy {event.version}</small>
      {event.recipient && <small>{event.recipient} · {origins[event.recipient]}</small>}
      {event.approved && <small>Allowed: {event.approved.join(', ') || 'none'}</small>}
      {event.fields && <small>Dispatched field names: {event.fields.join(', ') || 'none'}</small>}
      {event.receipt && <code>{event.receipt}</code>}
    </li>)}</ol>}</div>
  </details>;
}
