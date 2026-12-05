import { Icon } from './ui.tsx';

export function Brand({ home, label = 'DataShadow home' }: { home: () => void; label?: string }) {
  return <button className="brand" onClick={home} aria-label={label}><span className="brand-mark"><Icon name="box" size={21}/></span>data<span>shadow</span><span className="brand-period">.</span></button>;
}

export function About({ shop, privacy }: { shop: () => void; privacy: () => void }) {
  return <div className="landing">
    <a className="skip-link" href="#about-main" onClick={event => { event.preventDefault(); document.getElementById('about-main')?.focus(); }}>Skip to content</a>
    <header className="landing-header shell"><Brand home={shop}/><nav aria-label="About navigation">
      <a href="#how-it-works">How it works</a><button className="text-button" onClick={privacy}>Privacy settings</button></nav>
      <button className="primary" onClick={shop}>Go to the shop</button></header>
    <main className="shell about-main" id="about-main" tabIndex={-1}>
      <section className="about-intro">
        <div><p className="eyebrow">Personal essentials. Everyday groceries.</p><h1>Your purchases.<br/>Your business.</h1>
          <p>From personal essentials to everyday groceries, shop without sharing more than necessary. Start shopping without creating a permanent account.</p>
          <button className="primary" onClick={shop}>Browse the shop <Icon name="arrow" size={16}/></button></div>
        <img src="/products/grocery-hero.webp" width="1536" height="1024" alt="A canvas grocery tote filled with fresh produce and bread"/>
      </section>
      <section className="about-explainer" id="how-it-works">
        <h2>Each service gets what it needs.</h2>
        <div className="about-recipients">
          <article><Icon name="box"/><h3>Warehouse</h3><p>Receives the items and quantities needed to pack your order.</p></article>
          <article><Icon name="pin"/><h3>Delivery partner</h3><p>Receives the confirmed destination and delivery reference. The itemized basket isn’t included in the delivery request.</p></article>
          <article><Icon name="card"/><h3>Payment provider</h3><p>Receives the amount and payment authorization details. Payments are simulated in this demo.</p></article>
        </div>
      </section>
      <section className="about-local" id="the-difference">
        <div><h2>Everything you need. Nothing more shared.</h2><p>Search, compare basket prices, and get optional suggestions on this device. After your first visit, you can browse the saved catalogue offline.</p></div>
        <button className="secondary" onClick={privacy}>Explore your privacy choices</button>
      </section>
    </main>
    <footer className="shell shop-footer"><span>DataShadow · SpectoV buildathon demo</span><button className="text-button" onClick={shop}>Continue shopping</button></footer>
  </div>;
}
