import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { categories } from '../fixtures/catalog.ts';
import type { Preferences } from './local.ts';
import { Icon, Modal, money } from './ui.tsx';

function Toggle({ label, description, checked, disabled, change }: {
  label: string; description: string; checked: boolean; disabled?: boolean; change: (checked: boolean) => void;
}) {
  const descriptionId = useId();
  return <label className={`privacy-toggle-row${disabled ? ' unavailable' : ''}`}>
    <span><strong>{label}</strong><span className="setting-description" id={descriptionId}>{description}</span></span>
    <input type="checkbox" role="switch" aria-label={label} aria-describedby={descriptionId} checked={checked} disabled={disabled}
      onChange={event => change(event.target.checked)}/>
  </label>;
}

export function PrivacySettings({ dark, changeTheme, profile, ready, update, orders, clearOrders, deleteProfile, clearHistory, reset,
  busy, online, hasExamples, modelReady, prepared, shared, prepare, contribute, inspector, shop }: {
  dark: boolean; changeTheme: (dark: boolean) => void;
  profile: Preferences; ready: boolean; update: (value: Preferences) => void;
  orders: { requestId: string; orderRef: string; totalPaise: number }[];
  clearOrders: () => void; deleteProfile: () => void; clearHistory: () => void; reset: () => void;
  busy: boolean; online: boolean; hasExamples: boolean; modelReady: boolean; prepared: boolean; shared: boolean;
  prepare: () => void; contribute: () => void; inspector: ReactNode; shop: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmOrders, setConfirmOrders] = useState(false);
  return <section className="privacy-settings content">
    <header className="privacy-heading"><p className="eyebrow">PRIVACY CENTRE</p><h1>Your shopping.<br/>Your rules.</h1>
      <p>Choose what DataShadow remembers and how your recommendations work.</p></header>
    <section className="privacy-status" aria-label="Shopping privacy status" aria-live="polite">
      <Icon name="shield" size={26}/><div><h2>{!ready ? 'Loading your choices…' : profile.enabled ? 'Personalized shopping is on' : 'Private shopping is on'}</h2>
        <p>{profile.enabled ? 'Your preferences are stored on this device.' : 'Your browsing activity is not retained for personalization.'}</p><p>No permanent online account required.</p></div>
    </section>
    <section className="privacy-section" aria-labelledby="suggestions-heading">
      <h2 id="suggestions-heading">Your preferences</h2><div className="settings-surface">
      <Toggle label="Personalize my shopping" description="Get suggestions based on what you like. Your shopping history stays on this device."
        checked={profile.enabled} disabled={!ready} change={enabled => update({ ...profile, enabled })}/>
      {profile.enabled && <p className="setting-hint">Turning this off clears saved searches and recommendation preferences and stops saving new orders. Existing saved orders stay until you clear them.</p>}
      {profile.enabled && <details className="favourite-settings"><summary>Choose what you like</summary>
        <p>Pick a few favourite aisles to help us suggest things you’ll enjoy.</p>
        <div className="chips">{categories.filter(([key]) => !['care', 'wellness'].includes(key)).map(([key, name]) =>
          <button key={key} aria-pressed={profile.favorites.includes(key)} className={profile.favorites.includes(key) ? 'selected' : ''}
            onClick={() => update({ ...profile, favorites: profile.favorites.includes(key)
              ? profile.favorites.filter(item => item !== key) : [...profile.favorites, key] })}>{name}</button>)}</div>
      </details>}
      <Toggle label="Help improve recommendations" description="Help improve product suggestions for everyone without uploading your raw shopping history."
        checked={profile.enabled && profile.learning} disabled={!ready || !profile.enabled} change={learning => update({ ...profile, learning })}/>
      {!profile.enabled && <p className="setting-hint">Turn on personalization first to choose whether to help.</p>}
      <p className="setting-hint">A small model update can still indirectly reveal information about training activity. You approve each contribution.</p>
      <details className="sharing-disclosure"><summary>Learn more about what’s shared</summary>
        <p>Your device prepares a small model update from eligible preferences. Your searches, itemized shopping history, and delivery details are not included.</p>
        <p>You can prepare the update locally and inspect what will be sent before sharing.</p>
        <p>Personal care, wellness, and sensitive products aren’t used to learn your preferences or automatically suggested from your purchases.</p>
      </details>
      {profile.enabled && profile.learning && <div className="contribution-choice">
        <div><h3>{prepared ? 'Your contribution is ready' : shared ? 'Thanks for helping' : 'Contribute when you’re ready'}</h3>
          <p>{prepared ? 'Nothing has been sent. You can inspect the update below before choosing to share.' : shared
            ? 'Your contribution was accepted. You can help again when the next opportunity is available.'
            : 'Prepare an update on this device, then decide whether to share it.'}</p>
          {!online && <p className="setting-hint">You’re offline. Suggestions still work here; sharing needs a connection.</p>}
          {!shared && !hasExamples && <p className="setting-hint">Choose a favourite aisle or add an everyday item to get started.</p>}
          {!shared && hasExamples && !modelReady && <p className="setting-hint">Shared suggestions aren’t available yet. Connect to load them, or refresh them in the inspector.</p>}
        </div>
        {!shared && <button className={prepared ? 'primary' : 'secondary'} disabled={busy || (prepared ? !online : !modelReady || !hasExamples)}
          onClick={prepared ? contribute : prepare}>{prepared ? 'Share this contribution' : 'Prepare contribution'}</button>}
      </div>}
      <button className="text-button view-picks" onClick={shop}>See your suggestions</button></div>
    </section>
    <section className="privacy-section" aria-labelledby="data-heading"><h2 id="data-heading">Manage your data</h2>
      <p className="section-description">You can clear or change these whenever you like.</p>
      <div className="settings-list">
        <button className="settings-action" disabled={!ready || !profile.history.length} onClick={clearHistory}>
          <span className="settings-label"><Icon name="clock" size={18}/><span><strong>Clear search history</strong><span className="setting-description">{profile.history.length ? `${profile.history.length} saved ${profile.history.length === 1 ? 'search' : 'searches'}` : 'No saved searches on this device'}</span></span></span><span>Clear</span></button>
        <button className="settings-action" disabled={!ready || !profile.enabled} onClick={reset}>
          <span className="settings-label"><Icon name="sliders" size={18}/><span><strong>Reset recommendations</strong><span className="setting-description">Start fresh with your suggestions and favourite aisles.</span></span></span><span>Reset</span></button>
        <details className="order-settings"><summary><span className="settings-label"><Icon name="receipt" size={18}/><span><strong>Manage completed orders</strong><span className="setting-description">{orders.length ? `${orders.length} saved on this device` : 'Choose whether to save future orders'}</span></span></span><Icon name="chevron" size={18}/></summary>
          <div className="order-settings-content"><Toggle label="Save completed orders" description="Keep a record of future completed orders on this device."
            checked={profile.enabled && profile.retainedOrders} disabled={!profile.enabled || !ready} change={retainedOrders => update({ ...profile, retainedOrders })}/>
            {!profile.enabled && <p className="setting-hint">Personalization must be on to save future completed orders.</p>}
            <p className="setting-hint">Turning this off stops saving new orders. Existing saved orders stay until you clear them.</p>
            {orders.length ? <><ul className="plain-list saved-order-list">{orders.map(order => <li key={order.requestId}>
              <span>{order.orderRef.slice(0, 8).toUpperCase()} · Completed</span><strong>{money(order.totalPaise)}</strong></li>)}</ul>
              <button className="secondary" onClick={() => setConfirmOrders(true)}>Clear completed orders</button></> : <p className="setting-hint">No completed orders are saved.</p>}
          </div>
        </details>
        <button className="settings-action destructive" disabled={!ready || (!profile.enabled && !orders.length)} onClick={() => setConfirmDelete(true)}>
          <span className="settings-label"><Icon name="trash" size={18}/><span><strong>Delete local profile</strong><span className="setting-description">Remove saved preferences, searches, and completed orders.</span></span></span><span>Delete</span></button>
      </div>
      <p className="setting-hint">These choices apply to this browser. Other people using this browser may see saved data. An active checkout stays available while this tab is open. Closing it can prevent order recovery.</p>
    </section>
    <section className="privacy-section"><h2>Appearance</h2><div className="settings-surface">
      <Toggle label="Dark mode" description="Use a darker look on this device." checked={dark} change={changeTheme}/>
    </div></section>
    {inspector}
    {confirmDelete && <Modal title="Delete your local profile?" close={() => setConfirmDelete(false)}>
      <p>Your saved preferences, searches, and completed orders will be removed from this device. Personalization and shared participation will be turned off.</p>
      <p>Your active checkout will stay available.</p><div className="actions spaced"><button className="secondary" onClick={() => setConfirmDelete(false)}>Keep my profile</button>
        <button className="danger-button" onClick={() => { deleteProfile(); setConfirmDelete(false); }}>Delete local profile</button></div></Modal>}
    {confirmOrders && <Modal title="Clear completed orders?" close={() => setConfirmOrders(false)}>
      <p>Saved completed orders will be removed from this device. Your active checkout won’t change.</p><div className="actions spaced"><button className="secondary" onClick={() => setConfirmOrders(false)}>Keep orders</button>
        <button className="danger-button" onClick={() => { clearOrders(); setConfirmOrders(false); }}>Clear completed orders</button></div></Modal>}
  </section>;
}
