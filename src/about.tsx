import { Icon } from './ui.tsx';

export function Brand({ home }: { home: () => void }) {
  return <button className="brand" onClick={home} aria-label="DataShadow about"><span className="brand-mark"><Icon name="box" size={23}/></span>data<span>shadow</span><span className="brand-period">.</span></button>;
}

export function About({ shop, privacy }: { shop: () => void; privacy: () => void }) {
  return <div className="landing">
    <a className="skip-link" href="#about-main">Skip to content</a>
    <header className="landing-header shell"><Brand home={() => window.scrollTo({ top: 0, behavior: 'smooth' })}/>
      <nav aria-label="About navigation"><a href="#the-difference">The difference</a><a href="#how-it-works">How it works</a><button onClick={privacy}>Privacy centre</button></nav>
      <button className="primary" onClick={shop}>Try the shop</button>
    </header>
    <main id="about-main">
      <section className="landing-hero">
        <img className="landing-photo" src="/products/grocery-hero.webp" width="1536" height="1024" alt="A charcoal grocery tote filled with fresh tomatoes, carrots, bananas and bread on a kitchen counter" fetchPriority="high"/>
        <div className="landing-shade"/>
        <div className="shell landing-hero-inner">
          <p className="eyebrow"><span/> EVERYDAY SHOPPING. LESS SHARING.</p>
          <h1>Groceries delivered.<br/>Your data<br className="desktop-break"/> stays yours.</h1>
          <p className="landing-intro">A full basket shouldn’t cost you your privacy.<br className="desktop-break"/> Meet the grocery shop that keeps more on your device.</p>
          <div className="landing-actions"><button className="primary" onClick={shop}>Explore the demo</button><a href="#how-it-works">See how it works</a></div>
          <p className="hero-footnote">No account needed. No real payments. Just a better way to shop.</p>
        </div>
        <div className="photo-caption"><Icon name="shield" size={17}/><span>YOUR BASKET GOES PLACES.<br/><strong>Your browsing history doesn’t.</strong></span></div>
      </section>
      <div className="manifesto-strip shell"><span>Built for the SpectoV buildathon</span><span>Local search</span><span>Selective disclosure</span><span>You’re in control</span></div>
      <section className="shell difference-section" id="the-difference">
        <p className="eyebrow">A SMALLER DATA FOOTPRINT</p>
        <div className="difference-intro"><h2>Buy what you need.<br/>Share only what’s needed.</h2><p>Milk, midnight snacks, the personal stuff. Your basket is part of your life. DataShadow separates the order so each service receives only its part.</p></div>
        <div className="disclosure-story" id="how-it-works">
          <div className="story-lead"><Icon name="shield" size={38}/><h3>One order.<br/>Three separate views.</h3><p>You review the details before anything leaves your device.</p><button className="text-button" onClick={privacy}>Open the privacy centre</button></div>
          <div className="disclosure-rows">
            <article><Icon name="box" size={25}/><div><h3>The warehouse gets the basket.</h3><p>Products and quantities to pack your order. Your street address stays out.</p></div><span>PACK</span></article>
            <article><Icon name="card" size={25}/><div><h3>Payment gets the amount.</h3><p>A total and a payment reference. No shopping list or delivery address.</p></div><span>PAY</span></article>
            <article><Icon name="pin" size={25}/><div><h3>The courier gets the destination.</h3><p>A confirmed address to deliver to. No itemized basket.</p></div><span>DELIVER</span></article>
          </div>
        </div>
      </section>
      <section className="shell local-section"><p className="eyebrow">THE CLEVER PART STAYS CLOSE</p><h2>Your phone does<br/>more of the thinking.</h2><div><p>Search the catalog, compare your basket against a budget, and get optional recommendations right on your device. After the first visit, saved products are available to browse offline.</p><p>Shared learning is optional. You can inspect a numerical update and approve it separately. Checkout, stock confirmation, and delivery need a connection.</p><button className="secondary" onClick={privacy}>See your controls</button></div></section>
      <section className="shell landing-end"><span className="eyebrow">GOOD GROCERIES. FEWER TRADE-OFFS.</span><h2>Make yourself<br/>at home.</h2><button className="primary" onClick={shop}>Start shopping</button><p>Buildathon demo · Sample prices and simulated fulfilment.</p></section>
    </main>
    <footer className="shell landing-footer"><Brand home={() => window.scrollTo({ top: 0, behavior: 'smooth' })}/><span>Your purchases. Your business.</span><button className="text-button" onClick={privacy}>Privacy centre</button></footer>
  </div>;
}
