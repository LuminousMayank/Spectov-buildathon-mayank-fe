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
  searchProducts, totalFor, train } from './local.ts';
import type { Address, Area, Basket, Catalog, Coverage, Preferences } from './local.ts';
import { AddressPanel, BasketPanel, OrderPanel, PrivacyInspector, ReviewPanel } from './panels.tsx';
import { readLocal, readSession, writeLocal, writeSession } from './storage.ts';
import { CategoryRail, Heading, Icon, Modal, money, ProductImage, Products, Quantity } from './ui.tsx';
import { About, Brand } from './about.tsx';
import { PrivacySettings } from './privacy.tsx';
import { shopRecommendations } from './recommendations.ts';
import { MoreCampaigns, PersonalCampaign } from './storefront.tsx';
import { applyTheme } from './theme.ts';
import type { Theme } from './theme.ts';
import './style.css';

type Page = 'about' | 'home' | 'categories' | 'basket' | 'delivery' | 'review' | 'orders' | 'privacy';
type SavedOrder = { requestId: string; orderRef: string; basket: Basket; totalPaise: number };
type Model = { weights: number[]; modelVersion: number; roundId: string; expiresAt: number; count: number; lastCount: number; minimum: number };
const pages: Page[] = ['about', 'home', 'categories', 'basket', 'delivery', 'review', 'orders', 'privacy'];
function pageFromHash(): Page {
  const value = window.location.hash.slice(1) as Page;
  if (['the-difference', 'how-it-works', 'about-main'].includes(value)) return 'about';
  return pages.includes(value) ? value : 'home';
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
  const [theme, setTheme] = useState<Theme>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [inviteDismissed, setInviteDismissed] = useState(() => {
    try { return localStorage.getItem('datashadow-personalization-invite') === 'dismissed'; } catch { return false; }
  });
  const [searchFocused, setSearchFocused] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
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
    void Promise.all([readLocal<Preferences>('profile'), readLocal<SavedOrder[]>('orders')]).then(([value, orders]) => {
      const restored = value?.enabled ? value : freshPreferences();
      learningAllowed.current = restored.enabled && restored.learning;
      setProfile(restored);
      if (orders) setSaved(orders);
    }).catch(() => setMessage('Your saved choices could not be loaded. Private shopping is active.'))
      .finally(() => setPreferencesReady(true));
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
  async function setPreferences(value: Preferences) {
    if (!value.enabled) value = freshPreferences();
    learningAllowed.current = value.enabled && value.learning;
    setProfile(value);
    setDelta(undefined);
    if (!value.learning) {
      setModel(undefined);
      setGrant(undefined);
      writeSession('quick-learning-grant', undefined);
    }
    try {
      await writeLocal('profile', value.enabled ? value : undefined);
      return true;
    } catch {
      setMessage('Your choices could not be saved on this device. Please try again.');
      return false;
    }
  }

  async function clearSavedOrders() {
    try {
      await writeLocal('orders', undefined);
      setSaved([]);
      return true;
    } catch {
      setMessage('Saved orders could not be cleared. Please try again.');
      return false;
    }
  }

  async function deleteProfile() {
    const removed = await setPreferences(freshPreferences());
    const ordersRemoved = await clearSavedOrders();
    if (removed && ordersRemoved) setMessage('Your local profile has been deleted. Private shopping is active.');
  }
  useEffect(() => {
    if (!profile.enabled || !profile.learning) return;
    let canceled = false;
    void publicData<Model>('recommendation_model', log, online).then(value => {
      if (value && learningAllowed.current && !canceled) setModel(value);
    });
    return () => { canceled = true; };
  }, [profile.enabled, profile.learning, online, log]);

  useEffect(() => {
    const navigate = () => setPage(pageFromHash());
    window.addEventListener('popstate', navigate);
    return () => window.removeEventListener('popstate', navigate);
  }, []);

  function go(next: Page, preserveMessage = false) {
    if (next !== 'home' && next !== 'categories') {
      setQuery('');
      setSearchFocused(false);
    }
    window.history.pushState(null, '', `#${next}`);
    setPage(next);
    if (!preserveMessage) setMessage('');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function setArea(area: Area) {
    setAreaPin(area.pin);
    setChooseLocation(false);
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
  const personal = catalog?.products.filter(item => ['period-pads', 'body-wash', 'vitamins'].includes(item.id)) ?? [];
  const everyday = catalog?.products.filter(item => ['bananas', 'milk', 'ridge-chips', 'oats', 'basmati', 'surface-spray'].includes(item.id)) ?? [];
  const recommended = catalog ? shopRecommendations(catalog.products, profile, model?.weights ?? zero, stock) : [];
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

  function chooseCategory(next?: Category) {
    setCategory(next); setQuery(''); setIngredient(''); setPrice(''); go('categories');
  }

  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }

  function dismissInvite() {
    setInviteDismissed(true);
    try { localStorage.setItem('datashadow-personalization-invite', 'dismissed'); } catch { /* Keep it dismissed for this visit. */ }
  }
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
      if (current && learningAllowed.current) { setModel(current); setDelta(undefined); }
      else if (learningAllowed.current) setMessage('Connect once to load shared suggestions before preparing a contribution.');
    });
  }

  function trainHere() {
    if (!learningAllowed.current) return;
    if (!model) { setMessage('Connect once to load shared suggestions before preparing a contribution.'); return; }
    const examples = localExamples(profile);
    if (!examples.length) { setMessage('Choose a favourite aisle or add everyday products before preparing a contribution.'); return; }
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
      setMessage('Thanks! Your contribution was accepted without sending your raw shopping history.');
    });
  }

  const showRecent = searchFocused && profile.enabled && !query && profile.history.length > 0;
  const openHow = () => {
    go('about');
    requestAnimationFrame(() => scrollToSection('how-it-works'));
  };
  const productProps = { quantity: basket, stock, change,
    view: (item: Product) => { setDetail(item); } };
  if (page === 'about') return <About shop={() => { setQuery(''); setCategory(undefined); go('home');
          requestAnimationFrame(() => document.querySelector('.recommendation-section')?.scrollIntoView({ block: 'start' })); }} privacy={() => go('privacy')}/>;
  const showMobileBasket = count > 0 && (page === 'home' || page === 'categories');
  return <>
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
    <header className="site-header">
      <div className="shell topbar">
        <Brand home={() => { setCategory(undefined); setQuery(''); go('home'); }} label="DataShadow home"/>
        <button className="delivery-button" onClick={() => setChooseLocation(true)}>
          <span className="location-glyph"><Icon name="pin" size={20}/></span>
          <span><strong>{area?.name ?? 'Delivery area'}</strong><small>{hub ? `Est. ${hub.eta.join('–')} min` : 'Choose your area'}</small></span><Icon name="chevron" size={17}/>
        </button>
        <nav className="desktop-nav" aria-label="Main"><button onClick={() => chooseCategory()}>Categories</button>
          <button onClick={() => go('orders')}>Orders</button></nav>
        <button className="header-settings icon-button" aria-label="Privacy settings" onClick={() => go('privacy')}><Icon name="sliders" size={21}/></button>
        <button className="primary cart-top" aria-label={count ? `Basket, ${count} ${count === 1 ? 'item' : 'items'}` : 'Basket'} onClick={() => go('basket')}><Icon name="bag" size={18}/>
          <span className="cart-label">Basket</span>{count > 0 && <span className="cart-count">{count}</span>}</button>
      </div>
      <div className="shell search-wrap">
        <div className="search-box" onFocus={() => setSearchFocused(true)} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false);
        }}>
          <form className="searchbar" onSubmit={event => { event.preventDefault(); rememberSearch(); }}
            onKeyDown={event => { if (event.key === 'Escape') setSearchFocused(false); }}>
            <Icon name="search" size={21}/><input aria-label="Search products" placeholder="Search anything. Privately." value={query} onChange={event => setSearch(event.target.value)}/>
            {query && <button type="button" className="icon-button" aria-label="Clear search" onClick={() => setSearch('')}><Icon name="close" size={17}/></button>}
            <span>On-device search</span>
          </form>
          {showRecent && <div className="recent-searches"><strong>Recent searches</strong>
            {profile.history.slice(0, 5).map(term => <button key={term} onClick={() => { setSearch(term); setSearchFocused(false); }}><Icon name="clock" size={16}/>{term}</button>)}</div>}
        </div>
        <button className="secondary filter-button" aria-label="Filters" aria-expanded={filters} onClick={() => {
          setFilters(!filters);
          if (page !== 'home' && page !== 'categories') go('categories');
        }}><Icon name="sliders" size={18}/> <span>Filters</span></button>
      </div>
      {filters && <div className="shell filter-row"><label>Ingredient or attribute<input value={ingredient} placeholder="e.g. oats" onChange={e => setIngredient(e.target.value)}/></label>
        <label>Max price in ₹<input type="number" min="0" value={price} onChange={e => setPrice(e.target.value)}/></label>
        <button className="text-button" onClick={() => { setIngredient(''); setPrice(''); setCategory(undefined); }}>Clear filters</button></div>}
    </header>

    <main className={`shell main ${['home','categories'].includes(page) ? '' : 'narrow'}`} id="main" tabIndex={-1}>
      {!online && <div className="notice offline" role="status"><Icon name="wifi"/> Offline · Browse saved products and prepare your basket. Checkout waits for a connection.</div>}
      {message && <div className="notice feedback" role="status"><span>{message}</span>
        <button className="icon-button" aria-label="Dismiss message" onClick={() => setMessage('')}><Icon name="close" size={16}/></button></div>}
      {page === 'home' && !searched && <PersonalCampaign personal={() => scrollToSection('personal-essentials')}
        everyday={() => scrollToSection('everyday-essentials')}/>}
      {(page === 'home' || page === 'categories') && <>
        {!query && <section className="section"><Heading title="Shop by category" action={category
          ? <button className="text-button" onClick={() => setCategory(undefined)}>All products</button>
          : undefined}/>
          <CategoryRail choose={chooseCategory} current={category}/></section>}
        {loading && <p className="empty">Loading the public catalogue…</p>}
        {!loading && !catalog && <div className="empty"><h2>Catalogue unavailable</h2><p>Connect once to save the public catalogue to this device.</p>
          <button className="secondary" disabled={!online} onClick={() => void load(true)}>Try again</button></div>}
        {catalog && (searched || page === 'categories') && <section className="section">
          <Heading title={query.trim() ? 'Search results' : categories.find(([key]) => key === category)?.[1] ?? 'All products'}
            subtitle={`${search.length} ${search.length === 1 ? 'product' : 'products'}`}/>
          {search.length ? <Products items={search} {...productProps}/> : <div className="empty"><h2>No matches</h2><p>Try a different search or clear filters.</p></div>}</section>}
        {catalog && page === 'home' && !searched && <>
          <section className="section" id="personal-essentials">
            <Heading title="Personal care & wellness" action={<button className="text-button" onClick={() => chooseCategory('care')}>Shop personal care <Icon name="arrow" size={16}/></button>}/>
            <Products items={personal} {...productProps}/>
          </section>
          <section className="section" id="everyday-essentials">
            <Heading title="Everyday essentials" action={<button className="text-button" onClick={() => chooseCategory()}>View catalogue <Icon name="arrow" size={16}/></button>}/>
            <Products items={everyday} {...productProps}/>
          </section>
          <section className="section recommendation-section" aria-label={profile.enabled ? 'Picked for you' : 'Everyday favourites'}>
            <Heading title={profile.enabled ? 'Picked for you' : 'Everyday favourites'}
              subtitle={profile.enabled ? 'Suggestions based on what you like.' : undefined}
              action={profile.enabled && <span className="on-device">On your device</span>}/>
            {recommended.length ? <Products items={recommended.slice(0, 4)} {...productProps}/> : <p className="empty">No suggestions in stock right now. Try another aisle or delivery area.</p>}
          </section>
          {preferencesReady && !profile.enabled && !inviteDismissed && <aside className="personalization-invite">
            <div><h2>Make shopping more yours.</h2><p>Get recommendations based on what you like, with your shopping history kept on this device.</p></div>
            <div className="actions"><button className="secondary" onClick={() => { void setPreferences({ ...profile, enabled: true }); logLocal('recommend', log); }}>Enable personalization</button>
              <button className="text-button" onClick={dismissInvite}>Not now</button></div>
          </aside>}
          <MoreCampaigns personal={() => chooseCategory('care')} everyday={() => scrollToSection('everyday-essentials')} about={openHow} catalogue={() => chooseCategory()}/>
        </>}
        {catalog && (!online || catalog.expiresAt <= Date.now()) && <p className="muted small">Saved stock and prices are estimates. The warehouse confirms both when you reserve.</p>}
      </>}
      {page === 'basket' && <section className="content"><Heading title="Your basket"/>
        {catalog && <BasketPanel basket={basket} catalog={catalog} stock={stock} preferences={profile} change={change}
          logOptimize={() => logLocal('basket', log)} apply={setBasket} next={() => { if (active?.reservation && !['delivered','expired','canceled'].includes(active.reservation.status)) { go('orders'); return; }
            if (active && !active.reservation) { go('review'); return; } setAddress({ ...address, pin: address.pin || areaPin }); go('delivery'); }}/>}</section>}
      {page === 'delivery' && <section className="content"><Heading title="Where should we deliver?" subtitle="Your delivery details are reviewed on this device before anything is shared." action={<button className="text-button" onClick={() => go('basket')}>Back to basket</button>}/>
        <AddressPanel coverage={coverage} address={address} area={area} updateAddress={setAddress} select={setArea}
          online={online} onExtract={() => logLocal('extract', log)} review={prepareReview}/></section>}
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
          advance={changeFulfilment} cancel={cancel} shop={() => { setCategory(undefined); setQuery(''); go('home'); }}/> : <div className="empty"><Icon name="receipt" size={38}/><h2>{active ? 'Checkout in progress' : 'No active orders'}</h2>
          <button className="secondary" onClick={() => go(active ? 'review' : 'home')}>{active ? 'Return to checkout' : 'Back to shop'}</button></div>}
        {saved.length > 0 && <section className="card saved"><h3>Saved on this device</h3><ul className="plain-list">{saved.map(order => <li key={order.requestId}>
          <span>{order.orderRef.slice(0, 8).toUpperCase()} · Delivered</span><strong>{money(order.totalPaise)}</strong></li>)}</ul></section>}
      </section>}
      {page === 'privacy' && <PrivacySettings dark={theme === 'dark'} changeTheme={dark => { const next = dark ? 'dark' : 'light'; applyTheme(next); setTheme(next); }} profile={profile} ready={preferencesReady} orders={saved}
        update={value => { setPreferences(value); logLocal('recommend', log); }}
        clearHistory={() => { void setPreferences({ ...profile, history: [] }).then(saved => { if (saved) setMessage('Your saved search history has been cleared.'); }); }}
        reset={() => { void setPreferences({ ...profile, favorites: [], affinity: {}, history: [] }).then(saved => { if (saved) setMessage('Your suggestions have been reset. Choose a favourite aisle to start again.'); }); }}
        clearOrders={() => { void clearSavedOrders().then(cleared => { if (cleared) setMessage('Your saved completed orders have been cleared.'); }); }}
        deleteProfile={() => { void deleteProfile(); }}
        busy={busy} online={online} hasExamples={Boolean(localExamples(profile).length)} modelReady={Boolean(model)} prepared={Boolean(delta)}
        shared={Boolean(model && sharedRound === model.roundId)} prepare={trainHere} contribute={contribute}
        shop={() => { setQuery(''); setCategory(undefined); go('home');
          requestAnimationFrame(() => document.querySelector('.recommendation-section')?.scrollIntoView({ block: 'start' })); }}
        inspector={<PrivacyInspector events={events} online={online} cache={catalog ? catalog.expiresAt > Date.now() ? 'Public catalogue cached' : 'Saved catalogue is stale' : 'Catalogue unavailable'}>
          <section className="advanced-learning"><h3>Recommendation engine</h3>
            <dl className="inspector-facts"><div><dt>Local personalization</dt><dd>{profile.enabled ? 'Enabled' : 'Disabled'}</dd></div>
              <div><dt>Federated participation</dt><dd>{profile.enabled && profile.learning ? 'Opted in' : 'Disabled'}</dd></div>
              <div><dt>Shared model</dt><dd>{model ? `Version ${model.modelVersion}` : 'Not loaded'}</dd></div>
              {model && <><div><dt>Training round</dt><dd><code>{model.roundId}</code></dd></div>
                <div><dt>Contributions</dt><dd>{model.count} / {model.minimum} needed to aggregate</dd></div>
                <div><dt>Last aggregation</dt><dd>{model.lastCount} contributions</dd></div>
                <div><dt>Round expires</dt><dd>{new Date(model.expiresAt).toLocaleString()}</dd></div></>}
            </dl>
            <p>Local training produces a bounded numerical update. The learning service averages accepted updates when the round reaches its minimum contribution count.</p>
            <button className="secondary" disabled={!online || busy || !profile.enabled || !profile.learning} onClick={refreshModel}>Refresh shared model</button>
            {delta && <div className="update-inspection"><h4>Prepared model update</h4><p>{delta.length} values · magnitude {Math.hypot(...delta).toFixed(3)}</p>
              <code>[{delta.map(n => n.toFixed(3)).join(', ')}]</code></div>}
            {profile.enabled && <details className="advanced-exclusions"><summary>Categories excluded from learning</summary>
              <p>Personal care, wellness, and sensitive products are always excluded.</p><div className="chips">
              {categories.filter(([key]) => !['care', 'wellness'].includes(key)).map(([key, name]) =>
                <button key={key} aria-pressed={profile.exclude.includes(key)} className={profile.exclude.includes(key) ? 'selected' : ''}
                  onClick={() => { const excluded = profile.exclude.includes(key);
                    setPreferences({ ...profile, exclude: excluded ? profile.exclude.filter(item => item !== key) : [...profile.exclude, key],
                      ...(excluded ? {} : { affinity: { ...profile.affinity, [key]: 0 }, favorites: profile.favorites.filter(item => item !== key), history: [] }) });
                  }}>{name}</button>)}</div></details>}
          </section>
        </PrivacyInspector>}/>}
    </main>

    <footer className="shell shop-footer"><span>DataShadow · A buildathon demo</span><button className="text-button" onClick={() => go('about')}>About DataShadow</button><span>Product brands are shown for demonstration.</span></footer>
    {showMobileBasket && <div className="mobile-basket"><button className="primary" onClick={() => go('basket')}>
      <Icon name="bag" size={17}/> View basket <span>{count} {count === 1 ? 'item' : 'items'}</span></button></div>}
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {([['home','home','Home'], ['categories','grid','Categories'],
        ['orders','receipt','Orders'], ['privacy','sliders','Privacy']] as const).map(([path, icon, label]) =>
        <button key={path} aria-current={path === page ? 'page' : undefined} onClick={() => {
          if (path === 'home' || path === 'categories') { setQuery(''); setCategory(undefined); }
          if (path === 'home') { setIngredient(''); setPrice(''); }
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
      <div className="inline detail-price"><strong>{money(detail.pricePaise)}</strong><span className="muted">{money(Math.round(detail.pricePaise / detail.units * (detail.measure === 'g' || detail.measure === 'ml' ? 100 : 1)))} per {['g', 'ml'].includes(detail.measure) ? '100 ' : ''}{detail.measure}</span>
        <Quantity label={detail.name} limit={Math.min(20, stock[detail.id] ?? 0)} count={basket[detail.id] ?? 0} change={value => change(detail, value)}/></div>
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/sw.js').catch(() => undefined); });
}
