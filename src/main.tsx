import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Category, Product } from '../fixtures/catalog.ts';
import { categories } from '../fixtures/catalog.ts';
import { addressInput } from './shared/contracts.ts';
import { dimensions } from './shared/learning-contract.ts';
import { ApiError, demoAction, learningGrant, logLocal, protectedRequest, publicData } from './api.ts';
import type { Event } from './api.ts';
import { addressCourier, authorize, messageFor, reserve, tracking, withReceipt } from './checkout.ts';
import type { ActiveOrder } from './checkout.ts';
import { allowedPreference, eligibleWarehouses, emptyAddress, freshPreferences, indexProducts, localExamples,
  recommend, searchProducts, totalFor, train } from './local.ts';
import type { Address, Area, Basket, Catalog, Coverage, Preferences } from './local.ts';
import { AddressPanel, BasketPanel, OrderPanel, PrivacyInspector, ReviewPanel } from './panels.tsx';
import { readLocal, readSession, writeLocal, writeSession } from './storage.ts';
import { CategoryRail, Heading, Icon, Modal, money, ProductImage, Products, Quantity } from './ui.tsx';
import { About, Brand } from './about.tsx';
import './style.css';

type Page = 'about' | 'home' | 'categories' | 'basket' | 'delivery' | 'review' | 'orders' | 'privacy';
type SavedOrder = { requestId: string; orderRef: string; basket: Basket; totalPaise: number };
type Model = { weights: number[]; modelVersion: number; roundId: string; expiresAt: number; count: number; lastCount: number; minimum: number };
const pages: Page[] = ['about', 'home', 'categories', 'basket', 'delivery', 'review', 'orders', 'privacy'];
function pageFromHash(): Page {
  const value = window.location.hash.slice(1) as Page;
  return pages.includes(value) ? value : 'about';
}
const zero = Array<number>(dimensions).fill(0);
const fallbackStock: Record<string, number> = {};

function App() {
  const [active, setActive] = useState(() => readSession<ActiveOrder | undefined>('active-quick-order', undefined));
  const [page, setPage] = useState<Page>(() => active ? active.reservation ? 'orders' : 'review' : pageFromHash());
  const [catalog, setCatalog] = useState<Catalog>();
  const [coverage, setCoverage] = useState<Coverage>();
  const [areaPin, setAreaPin] = useState(() => readSession('quick-area', '560034'));
  const [basket, setBasket] = useState<Basket>(() => readSession('quick-basket', {}));
  const [address, setAddress] = useState<Address>(active?.address ?? emptyAddress);
  const [profile, setProfile] = useState(freshPreferences);
  const [saved, setSaved] = useState<SavedOrder[]>([]);
  const learningAllowed = useRef(false);
  const [model, setModel] = useState<Model>();
  const [delta, setDelta] = useState<number[]>();
  const [grant, setGrant] = useState(() => readSession<Awaited<ReturnType<typeof learningGrant>> | undefined>('quick-learning-grant', undefined));
  const [sharedRound, setSharedRound] = useState(() => readSession('quick-shared-round', ''));
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>();
  const [ingredient, setIngredient] = useState('');
  const [price, setPrice] = useState('');
  const [filters, setFilters] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [detail, setDetail] = useState<Product>();
  const [chooseLocation, setChooseLocation] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [message, setMessage] = useState('');
  const log = useCallback((entry: Event) => setEvents(previous => {
    const last = previous[0];
    if (last && last.operation === entry.operation && last.state === entry.state && entry.state === 'run_locally') return previous;
    return [entry, ...previous].slice(0, 40);
  }), []);

  const load = useCallback(async (force = false) => {
    const [items, zones] = await Promise.all([publicData<Catalog>('catalog', log, force),
      publicData<Coverage>('coverage', log, force)]);
    if (items) setCatalog(items);
    if (zones) setCoverage(zones);
    setLoading(false);
  }, [log]);
  useEffect(() => {
    void load(true);
    void readLocal<Preferences>('profile').then(async value => {
      if (!value) return;
      setProfile(value);
      learningAllowed.current = value.enabled && value.learning;
      if (learningAllowed.current) setModel(await readLocal<Model>('recommendation_model'));
    }).catch(() => undefined);
    void readLocal<SavedOrder[]>('orders').then(value => { if (value) setSaved(value); }).catch(() => undefined);
    const update = () => { setOnline(navigator.onLine); if (navigator.onLine) void load(true); };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, [load]);
  useEffect(() => { writeSession('quick-basket', basket); }, [basket]);
  useEffect(() => { writeSession('quick-area', areaPin); }, [areaPin]);

  function saveActive(order?: ActiveOrder) {
    setActive(order);
    if (!writeSession('active-quick-order', order)) setMessage('This browser could not save recovery data. Keep this tab open.');
  }
  function setPreferences(value: Preferences) {
    learningAllowed.current = value.enabled && value.learning;
    setProfile(value);
    setDelta(undefined);
    if (value.enabled) void writeLocal('profile', value).catch(() => setMessage('Browser storage is unavailable.'));
    else {
      void writeLocal('profile', undefined).catch(() => undefined);
      setModel(undefined);
    }
  }
  useEffect(() => {
    if (!profile.enabled || !profile.learning || !online) return;
    void publicData<Model>('recommendation_model', log, true).then(value => {
      if (value && learningAllowed.current) setModel(value);
    });
  }, [profile.enabled, profile.learning, online, log]);

  useEffect(() => {
    const navigate = () => setPage(pageFromHash());
    window.addEventListener('popstate', navigate);
    return () => window.removeEventListener('popstate', navigate);
  }, []);

  function go(next: Page, preserveMessage = false) {
    window.history.pushState(null, '', `#${next}`);
    setPage(next);
    if (!preserveMessage) setMessage('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function setArea(area: Area) {
    setAreaPin(area.pin);
    setChooseLocation(false);
  }

  function openLearning() {
    go('privacy');
    requestAnimationFrame(() => document.getElementById('federated-learning')?.scrollIntoView({ block: 'start' }));
  }

  const area = coverage?.areas.find(item => item.pin === areaPin);
  const candidates = area && coverage ? eligibleWarehouses(coverage, area) : [];
  const hub = candidates.find(candidate => Object.entries(basket).every(([id, amount]) =>
    (catalog?.stock[candidate.id]?.[id] ?? 0) >= amount)) ?? candidates[0];
  const stock = (hub && catalog?.stock[hub.id]) || fallbackStock;
  const count = Object.values(basket).reduce((sum, quantity) => sum + quantity, 0);
  const index = useMemo(() => indexProducts(catalog?.products ?? []), [catalog]);
  const search = useMemo(() => searchProducts(index, query, {
    category, ingredient, maxPaise: price ? Math.round(Number(price) * 100) : undefined,
  }), [index, query, category, ingredient, price]);
  const recommended = catalog ? recommend(catalog.products, profile, model?.weights ?? zero, stock) : [];
  const popular = catalog?.products.filter(product => ['bananas', 'tomatoes', 'milk', 'ridge-chips', 'oats', 'orange-juice', 'body-wash', 'basmati'].includes(product.id)) ?? [];
  const searched = query.trim().length > 0 || Boolean(ingredient || price || category);

  function change(product: Product, amount: number) {
    if (amount > 0 && !basket[product.id] && Object.keys(basket).length >= 10) {
      setMessage('A basket can hold up to ten different products.');
      return;
    }
    setBasket(current => {
      const next = { ...current };
      if (amount) next[product.id] = amount;
      else delete next[product.id];
      return next;
    });
    logLocal('basket', log);
    if (amount > (basket[product.id] ?? 0) && profile.enabled && allowedPreference(product, profile)) {
      setPreferences({ ...profile, affinity: { ...profile.affinity,
        [product.category]: Math.min(30, (profile.affinity[product.category] ?? 0) + 1) } });
    }
  }

  function chooseCategory(next: Category) { setCategory(next); setQuery(''); go('categories'); }
  function setSearch(value: string) {
    setQuery(value);
    setCategory(undefined);
    if (page !== 'home' && page !== 'categories') go('home');
    logLocal('search', log, Boolean(catalog));
  }
  function rememberSearch() {
    const term = query.trim();
    if (!term || !profile.enabled || search.some(product => !allowedPreference(product, profile)) || !search.length) return;
    if (/(pregnan|period|menstr|test kit|medical|intima|adult)/i.test(term)) return;
    setPreferences({ ...profile, history: [...new Set([term, ...profile.history])].slice(0, 15) });
  }

  function prepareReview() {
    if (active?.reservation && !['delivered','expired','canceled'].includes(active.reservation.status)) {
      setMessage('Finish or cancel the active checkout before starting another.');
      return;
    }
    const parsed = addressInput.safeParse(address);
    if (!parsed.success) { setMessage('Enter a street address, city and six-digit PIN. Leave out contact information.'); return; }
    if (!catalog || !coverage || !count) { setMessage('Add products and load the public delivery catalogue first.'); return; }
    const destinationArea = coverage.areas.find(item => item.pin === parsed.data.pin);
    if (!destinationArea) { setMessage('Choose a supported fictional delivery PIN.'); return; }
    const hubs = eligibleWarehouses(coverage, destinationArea);
    const selected = hubs.find(candidate => Object.entries(basket).every(([id, amount]) => (catalog.stock[candidate.id]?.[id] ?? 0) >= amount));
    if (!selected) { setMessage('No nearby warehouse has the full basket in the saved catalogue. Try another area or update your basket.'); return; }
    setAreaPin(destinationArea.pin);
    saveActive({ requestId: crypto.randomUUID(), warehouseId: selected.id, address: parsed.data, basket: { ...basket },
      reviewedTotal: totalFor(basket, catalog), receipts: [] });
    go('review');
  }

  async function perform(work: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try { await work(); } catch (error) { setMessage(messageFor(error)); }
    finally { locked.current = false; setBusy(false); }
  }

  async function startReservation() {
    if (!active) return;
    await perform(async () => {
      const response = await reserve(active, log);
      saveActive({ ...active, reservation: response.data, receipts: withReceipt(active, 'Warehouse reservation', response.receipt) });
      go('orders');
    });
  }

  async function verifyOrder(order: ActiveOrder) {
    if (!order.reservation) return;
    const current = await tracking(order.reservation, log);
    const closed = ['delivered','expired','canceled'].includes(current.status);
    const next = { ...order, reservation: { ...order.reservation, ...current,
      ...(closed ? { items: order.reservation.items, totalPaise: order.reservation.totalPaise,
        warehouseId: order.reservation.warehouseId, paymentRef: order.reservation.paymentRef } : {}),
      ...(current.state !== 'reserved' ? { payment: undefined } : {}) } };
    if (current.state === 'paid' && order.reservation.state !== 'paid') setBasket({});
    if (closed) {
      next.address = emptyAddress;
      setAddress(emptyAddress);
    }
    if (current.status === 'delivered' && order.reservation.status !== 'delivered') {
      if (profile.enabled && catalog) {
        const affinity = { ...profile.affinity };
        for (const product of catalog.products) {
          if (order.basket[product.id] && allowedPreference(product, profile)) {
            affinity[product.category] = Math.min(30, (affinity[product.category] ?? 0) + 3);
          }
        }
        setPreferences({ ...profile, affinity });
        if (profile.learning && navigator.onLine) void publicData<Model>('recommendation_model', log, true).then(value => {
          if (value && learningAllowed.current) setModel(value);
        });
      }
      next.address = emptyAddress;
      setAddress(emptyAddress);
      if (profile.enabled && profile.retainedOrders) {
        const record = { requestId: next.requestId, orderRef: current.orderRef, basket: next.basket, totalPaise: next.reservation.totalPaise };
        const previous = [record, ...saved.filter(item => item.requestId !== next.requestId)].slice(0, 12);
        setSaved(previous);
        await writeLocal('orders', previous);
      }
    }
    saveActive(next);
    return next;
  }

  useEffect(() => {
    if (!online || !active?.courierAccepted || active.reservation?.state !== 'paid'
      || active.reservation.status === 'delivered') return;
    const timer = window.setInterval(() => {
      if (locked.current) return;
      locked.current = true;
      void verifyOrder(active).catch(() => undefined).finally(() => { locked.current = false; });
    }, 2000);
    return () => window.clearInterval(timer);
  }, [active?.requestId, active?.courierAccepted, active?.reservation?.state, active?.reservation?.status, online, profile, catalog]);

  async function pay() {
    if (!active?.reservation?.payment) return;
    await perform(async () => {
      if (!active.reservation?.payment) return;
      const result = await authorize(active.reservation.payment, log);
      const paid = { ...active, payments: result.data, receipts: withReceipt(active, 'Simulated payment', result.receipt) };
      saveActive(paid);
      await verifyOrder(paid);
      setBasket({});
      void load(true);
    });
  }

  async function deliver() {
    if (!active?.reservation) return;
    await perform(async () => {
      if (!active.reservation) return;
      try {
        const response = await addressCourier(active.reservation, active.address, log);
        const accepted = { ...active, courierAccepted: true, receipts: withReceipt(active, 'Courier address accepted', response.receipt) };
        saveActive(accepted);
        await verifyOrder(accepted);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'address_already_received') { await verifyOrder(active); return; }
        throw error;
      }
    });
  }

  function cancel() {
    void perform(async () => {
      if (active?.reservation?.state === 'reserved') {
        await protectedRequest('cancel', {}, log, { ref: active.reservation.orderRef, credential: active.reservation.trackingToken });
      }
      saveActive(undefined);
      go('basket');
      void load(true);
    });
  }

  function changeFulfilment(role: string) {
    void perform(async () => {
      if (!active?.reservation?.shipmentRef) return;
      const reservation = active.reservation;
      if (!reservation.ready) {
        await demoAction('warehouse', `/demo/orders/${reservation.orderRef}/pack`, role, {});
      } else {
        const status = reservation.status === 'address_received' ? 'picked_up'
          : reservation.status === 'picked_up' ? 'out_for_delivery' : 'delivered';
        await demoAction('courier', `/driver/shipments/${reservation.shipmentRef}/status`, role, { status });
      }
      await verifyOrder(active);
    });
  }

  function refreshModel() {
    void perform(async () => {
      if (!profile.enabled || !profile.learning) return;
      const current = await publicData<Model>('recommendation_model', log, true);
      if (current) { setModel(current); setDelta(undefined); }
      else setMessage('Connect once to download a public model before training.');
    });
  }

  function trainHere() {
    if (!model) { setMessage('Load the shared model to start a round.'); return; }
    const examples = localExamples(profile);
    if (!examples.length) { setMessage('Choose a favourite category or add everyday products before training.'); return; }
    if (logLocal('train', log)) setDelta(train(model.weights, examples));
  }

  function contribute() {
    void perform(async () => {
      if (!delta || !model || !profile.enabled || !profile.learning || sharedRound === model.roundId) return;
      if (!navigator.onLine) { setMessage('You’re offline. Your update stays here until you choose to share it.'); return; }
      let permit = grant;
      if (!permit || permit.roundId !== model.roundId || permit.expiresAt <= Date.now()) {
        permit = await learningGrant();
        setGrant(permit);
        writeSession('quick-learning-grant', permit);
      }
      if (!learningAllowed.current) return;
      if (permit.roundId !== model.roundId) throw new ApiError(409, 'round_closed');
      const response = await protectedRequest<Model>('contribute', {
        roundId: model.roundId, modelVersion: model.modelVersion, update: delta,
      }, log, { ref: permit.roundId, credential: permit.token, expiresAt: permit.expiresAt });
      setSharedRound(model.roundId);
      writeSession('quick-shared-round', model.roundId);
      if (learningAllowed.current) setModel(response.data);
      void writeLocal('recommendation_model', response.data).catch(() => undefined);
      setDelta(undefined);
      setMessage(response.data.lastCount && response.data.modelVersion !== model.modelVersion
        ? 'The shared model advanced after averaging contributions.' : 'Update accepted. The round needs another contribution.');
    });
  }

  const sharedModelLabel = model ? `Shared model v${model.modelVersion}` : 'Shared model is off';
  const productProps = { quantity: basket, stock, change,
    view: (item: Product) => { setDetail(item); } };
  if (page === 'about') return <About shop={() => { setQuery(''); setCategory(undefined); go('home'); }} privacy={() => go('privacy')}/>;
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="demo-strip">THE DATASHADOW DEMO <span>·</span> Real products. Sample prices. Simulated delivery.</div>
    <header className="site-header">
      <div className="shell topbar">
        <Brand home={() => go('about')}/>
        <button className="delivery-button" onClick={() => setChooseLocation(true)}>
          <span className="location-glyph"><Icon name="pin" size={20}/></span>
          <span><strong>{area?.name ?? 'Delivery area'}</strong><small>{hub ? `Est. ${hub.eta.join('–')} min · Fictional service` : 'Choose your area'}</small></span><Icon name="chevron" size={17}/>
        </button>
        <nav className="desktop-nav" aria-label="Main"><button onClick={() => go('about')}>About</button><button onClick={() => { setCategory(undefined); go('categories'); }}>Categories</button>
          <button onClick={() => go('orders')}>Orders</button><button onClick={() => go('privacy')}><Icon name="shield" size={18}/> Privacy</button></nav>
        <button className="primary cart-top" onClick={() => go('basket')}><Icon name="bag" size={18}/> <span>{count ? `${count} in basket` : 'Basket'}</span></button>
      </div>
      <div className="shell search-wrap"><form className="searchbar" onSubmit={event => { event.preventDefault(); rememberSearch(); }}>
        <Icon name="search" size={22}/><input aria-label="Search products" placeholder="Search anything. Privately." value={query} onChange={event => setSearch(event.target.value)}/>
        {query && <button type="button" className="icon-button" aria-label="Clear search" onClick={() => setSearch('')}><Icon name="close" size={17}/></button>}
        <span><Icon name="shield" size={15}/> On-device search</span></form>
        <button className="secondary filter-button" aria-expanded={filters} onClick={() => {
          setFilters(!filters);
          if (page !== 'home' && page !== 'categories') go('categories');
        }}><Icon name="sliders" size={18}/> <span>Filters</span></button>
      </div>
      {filters && <div className="shell filter-row"><label>Ingredient or attribute<input value={ingredient} placeholder="e.g. oats" onChange={e => setIngredient(e.target.value)}/></label>
        <label>Max price in ₹<input type="number" min="0" value={price} onChange={e => setPrice(e.target.value)}/></label>
        <button className="text-button" onClick={() => { setIngredient(''); setPrice(''); setCategory(undefined); }}>Clear filters</button></div>}
    </header>

    <main className={`shell main ${['home','categories'].includes(page) ? '' : 'narrow'}`} id="main">
      {!online && <div className="notice offline" role="status"><Icon name="wifi"/> Offline · Browse saved products and prepare your basket. Checkout waits for a connection.</div>}
      {message && <div className="notice feedback" role="status"><span>{message}</span>
        <button className="icon-button" aria-label="Dismiss message" onClick={() => setMessage('')}><Icon name="close" size={16}/></button></div>}
      {page === 'home' && !searched && <>
        <section className="hero shop-hero">
          <img className="shop-hero-photo" src="/products/grocery-hero.webp" alt="Fresh groceries in a canvas tote"/>
          <div className="hero-copy"><p className="eyebrow">YOUR EVERYDAY, BETTER.</p><h1>A full basket.<br/>A smaller footprint.</h1>
            <p>All the essentials. Only the data that’s essential.</p><button className="hero-cta" onClick={() => { setCategory(undefined); go('categories'); }}>Shop the essentials</button></div>
        </section>
        <button className="about-banner" onClick={() => go('about')}><Icon name="shield" size={22}/><span><strong>Your purchases. Your business.</strong><small>Meet DataShadow. See why we built a more private way to shop.</small></span><span className="banner-link">About us</span></button>
      </>}
      {(page === 'home' || page === 'categories') && <>
        {!query && <section className="section"><Heading title="Shop by category" action={category
          ? <button className="text-button" onClick={() => setCategory(undefined)}>All products</button>
          : <button className="text-button" onClick={openLearning}>Recommendations</button>}/>
          <CategoryRail choose={chooseCategory} current={category}/></section>}
        {loading && <p className="empty">Loading the public catalogue…</p>}
        {!loading && !catalog && <div className="empty"><h2>Catalogue unavailable</h2><p>Connect once to save the public catalogue to this device.</p>
          <button className="secondary" disabled={!online} onClick={() => void load(true)}>Try again</button></div>}
        {catalog && (searched || page === 'categories') && <section className="section">
          <Heading title={query.trim() ? 'Search results' : categories.find(([key]) => key === category)?.[1] ?? 'All products'}
            subtitle={`${search.length} ${search.length === 1 ? 'product' : 'products'} · Filtered on this device`}/>
          {search.length ? <Products items={search} {...productProps}/> : <div className="empty"><h2>No matches</h2><p>Try a different search or clear filters.</p></div>}</section>}
        {catalog && page === 'home' && !searched && <>
          <section className="section"><Heading title="Everyday essentials" action={<button className="text-button" onClick={() => go('categories')}>See all</button>}/>
            <Products items={popular.slice(0, 6)} {...productProps}/></section>
          <section className="section"><Heading title={profile.enabled ? 'Recommended for you' : 'Popular products'}
            subtitle={profile.enabled ? `Ranked on this device from eligible purchases and favourites. ${sharedModelLabel}.` : 'Turn on recommendations to learn from eligible purchases on this device.'}
            action={<button className="text-button" onClick={openLearning}>Recommendation settings</button>}/>
            <Products items={(profile.enabled ? recommended : recommended.filter(product => !popular.slice(0, 6).includes(product))).slice(0, 6)} {...productProps}/></section>
          {profile.enabled && profile.retainedOrders && saved.length > 0 && <section className="section">
            <Heading title="Previously purchased" subtitle="From your saved orders on this device."/>
            <Products items={catalog.products.filter(product => allowedPreference(product, profile)
              && saved.some(order => order.basket[product.id])).slice(0, 6)} {...productProps}/></section>}
        </>}
        {catalog && (!online || catalog.expiresAt <= Date.now()) && <p className="muted small">Saved stock and prices are estimates. The warehouse confirms both when you reserve.</p>}
      </>}
      {page === 'basket' && <section className="content"><Heading title="Your basket"/>
        {catalog && <BasketPanel basket={basket} catalog={catalog} stock={stock} preferences={profile} change={change}
          logOptimize={() => logLocal('basket', log)} apply={setBasket} next={() => { if (active?.reservation && !['delivered','expired','canceled'].includes(active.reservation.status)) { go('orders'); return; }
            if (active && !active.reservation) { go('review'); return; } setAddress({ ...address, pin: address.pin || areaPin }); go('delivery'); }}/>}</section>}
      {page === 'delivery' && <section className="content"><Heading title="Delivery details" action={<button className="text-button" onClick={() => go('basket')}>Back to basket</button>}/>
        <AddressPanel coverage={coverage} address={address} area={area} updateAddress={setAddress} select={setArea}
          onExtract={() => logLocal('extract', log)} review={prepareReview}/></section>}
      {page === 'review' && active && catalog && <section className="content">
        <ReviewPanel order={active} catalog={catalog} hub={coverage?.warehouses.find(hub => hub.id === active.warehouseId)}
          online={online} busy={busy} confirm={() => void startReservation()} edit={() => {
            if (busy) return;
            // Keep the idempotency key with the current review after a network failure.
            if (events.some(event => event.operation === 'reserve' && event.state === 'request_failed')) {
              setMessage('Retry the reservation first so the warehouse can confirm its outcome.');
              return;
            }
            saveActive(undefined);
            go('delivery');
          }}/></section>}
      {page === 'orders' && <section className="content"><Heading title="Orders"/>
        {active?.reservation && catalog ? <OrderPanel order={active} catalog={catalog} busy={busy} online={online}
          startPayment={() => void pay()} submitDelivery={() => void deliver()} refresh={() => void perform(async () => { await verifyOrder(active); })}
          advance={changeFulfilment} cancel={cancel}/> : <div className="empty"><Icon name="receipt" size={38}/><h2>{active ? 'Checkout in progress' : 'No active orders'}</h2>
          <button className="secondary" onClick={() => go(active ? 'review' : 'home')}>{active ? 'Return to checkout' : 'Back to shop'}</button></div>}
        {saved.length > 0 && <section className="card saved"><h3>Saved on this device</h3><ul className="plain-list">{saved.map(order => <li key={order.requestId}>
          <span>{order.orderRef.slice(0, 8).toUpperCase()} · Delivered</span><strong>{money(order.totalPaise)}</strong></li>)}</ul></section>}
      </section>}
      {page === 'orders' && active?.reservation?.status === 'delivered' && <section className="card saved">
        <Heading title="Recommendations after this order" subtitle={profile.enabled
          ? `This order updated eligible category preferences on this device. ${sharedModelLabel}.`
          : 'Enable recommendations to use future purchases on this device.'}
          action={<button className="text-button" onClick={openLearning}>Recommendation settings</button>}/>
      </section>}
      {page === 'privacy' && <section className="content stack"><Heading title="Privacy centre" subtitle="Manage what this browser keeps and what the services receive."/>
        <div className="privacy-grid"><section className="card stack"><Heading title="Your device"/>
          <label className="check"><input type="checkbox" checked={profile.enabled} onChange={e => setPreferences(e.target.checked ? { ...freshPreferences(), enabled: true } : freshPreferences())}/> Personalized shopping on this device</label>
          <p>{profile.enabled ? 'This browser can remember your preferences. Anyone with access to this browser profile may see saved data.' :
            'Private session is active. Preferences and behavioural history are not retained.'}</p>
          {profile.enabled && <label className="check"><input type="checkbox" checked={profile.retainedOrders}
            onChange={e => setPreferences({ ...profile, retainedOrders: e.target.checked })}/> Keep completed order history</label>}
          <div className="actions">
            <button className="secondary" onClick={() => setPreferences({ ...profile, history: [] })}>Clear searches</button>
            <button className="secondary" onClick={() => setPreferences({ ...profile, favorites: [], affinity: {} })}>Reset recommendations</button>
            <button className="secondary" onClick={() => { setSaved([]); void writeLocal('orders', undefined); }}>Clear completed orders</button>
            <button className="secondary" onClick={() => { setPreferences(freshPreferences()); setSaved([]); void writeLocal('orders', undefined); }}>Delete local profile</button>
          </div>
          <small>Active recovery credentials stay in this tab until it closes or the checkout is canceled. Keep the tab open while completing your order.</small>
        </section>
        <section className="card stack"><Heading title="Personalization"/>
          {profile.enabled ? <><p>Choose your favourite categories.</p><div className="chips">
            {categories.filter(([key]) => !['care', 'wellness'].includes(key)).map(([key, name]) =>
              <button className={profile.favorites.includes(key) ? 'selected' : ''} key={key} onClick={() => {
                setPreferences({ ...profile, favorites: profile.favorites.includes(key)
                  ? profile.favorites.filter(item => item !== key) : [...profile.favorites, key] });
                logLocal('recommend', log);
              }}>{name}</button>)}</div>
            <details><summary>Exclude categories from learning</summary><div className="chips">
              {categories.filter(([key]) => !['care', 'wellness'].includes(key)).map(([key, name]) =>
                <button className={profile.exclude.includes(key) ? 'selected' : ''} key={key} onClick={() => {
                  const excluded = profile.exclude.includes(key);
                  setPreferences({ ...profile, exclude: excluded ? profile.exclude.filter(item => item !== key) : [...profile.exclude, key],
                    ...(excluded ? {} : { affinity: { ...profile.affinity, [key]: 0 },
                      favorites: profile.favorites.filter(item => item !== key), history: [] }) });
                }}>{name}</button>)}</div></details>
            <small>Personal care and wellness activity stays out of behavioural learning.</small>
            {profile.history.length > 0 && <small>Saved searches on this device · {profile.history.length}</small>}</> :
            <p>Enable a local profile to choose favourite aisles and keep recommendations across visits.</p>}
        </section></div>
        <section id="federated-learning" className="card stack"><Heading title="Recommendations & federated learning" subtitle="See which model is downloaded and how purchases affect your recommendations."/>
          <span className="badge">{profile.enabled ? 'On-device recommendations active' : 'On-device recommendations off'}</span>
          {!profile.enabled && <button className="secondary" onClick={() => setPreferences({ ...freshPreferences(), enabled: true })}>Enable on-device recommendations</button>}
          {profile.enabled && <p>Eligible categories in a completed order get a local boost. Downloading the shared model adds broad category signals. Sharing your own update is a separate choice.</p>}
          <label className="check"><input type="checkbox" disabled={!profile.enabled} checked={profile.learning} onChange={event => {
            setPreferences({ ...profile, learning: event.target.checked });
            if (!event.target.checked) setModel(undefined);
          }}/> Participate in shared recommendations</label>
          <p>Only a bounded numerical update is shared. Updates can still reveal information about training data.</p>
          {profile.learning && <><div className="actions"><button className="secondary" disabled={!online || busy} onClick={refreshModel}>Load shared model</button>
            <button className="secondary" disabled={busy || !model} onClick={trainHere}>Train on this device</button></div>
            {model && <span className="badge">Model v{model.modelVersion} · {model.count}/{model.minimum} contributions this round</span>}
            {delta && <div className="notice"><div><strong>Update ready · {delta.length} numbers</strong><p>Magnitude {Math.hypot(...delta).toFixed(3)}. Review this update before sharing.</p>
              <code>[{delta.map(n => n.toFixed(3)).join(', ')}]</code></div><button className="primary" disabled={busy || !online || sharedRound === model?.roundId} onClick={contribute}>Share this update</button></div>}</>}
        </section>
        <PrivacyInspector events={events} online={online} cache={catalog ? catalog.expiresAt > Date.now() ? 'Public catalogue cached' : 'Saved catalogue is stale' : 'Catalogue unavailable'}/>
      </section>}
    </main>

    <footer className="shell shop-footer"><span>DataShadow · A buildathon demo</span><button className="text-button" onClick={() => go('about')}>About DataShadow</button><span>Product brands are shown for demonstration.</span></footer>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {([['home','home','Home'], ['categories','grid','Categories'], ['basket','bag',count ? `Basket (${count})` : 'Basket'],
        ['orders','receipt','Orders'], ['privacy','shield','Privacy']] as const).map(([path, icon, label]) =>
        <button key={path} aria-current={path === page ? 'page' : undefined} onClick={() => {
          if (path === 'home' || path === 'categories') { setQuery(''); setCategory(undefined); }
          go(path);
        }}><Icon name={icon} size={20}/><span>{label}</span></button>)}
    </nav>

    {chooseLocation && <Modal title="Choose delivery area" close={() => setChooseLocation(false)}>
      <p className="muted">Distance and coverage are calculated on this device.</p>
      <div className="area-list">{coverage?.areas.map(candidate => <button key={candidate.pin} className="area-option" onClick={() => setArea(candidate)}>
        <Icon name="pin" size={18}/><span>{candidate.name}<small>{candidate.pin}</small></span>{candidate.pin === areaPin && <Icon name="check"/>}</button>)}</div>
    </Modal>}
    {detail && <Modal title={detail.name} close={() => setDetail(undefined)}>
      <div className="detail-picture"><ProductImage image={detail.image}/></div>
      <p>{detail.brand} · {detail.size}</p><p className="muted">Attributes · {detail.tags.join(', ')}</p>
      {detail.sensitive && <p className="notice">Discreet packaging in this fictional demo. Physical labels may still be visible.</p>}
      <div className="inline detail-price"><strong>{money(detail.pricePaise)}</strong><span className="muted">{money(Math.round(detail.pricePaise / detail.units * (detail.measure === 'g' || detail.measure === 'ml' ? 100 : 1)))} per {['g', 'ml'].includes(detail.measure) ? '100 ' : ''}{detail.measure}</span>
        <Quantity label={detail.name} limit={Math.min(20, stock[detail.id] ?? 0)} count={basket[detail.id] ?? 0} change={value => change(detail, value)}/></div>
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
}
