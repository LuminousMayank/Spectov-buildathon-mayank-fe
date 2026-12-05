import { useState } from 'react';
import { Icon, ProductImage } from './ui.tsx';

export function PersonalCampaign({ personal, everyday }: { personal: () => void; everyday: () => void }) {
  return <section className="personal-campaign">
    <div className="campaign-copy">
      <p className="eyebrow">Your purchases. Your business.</p>
      <h1>Some things are<br/> just personal.</h1>
      <p>From personal care to everyday essentials, get what you need without unnecessary data sharing.</p>
      <div className="campaign-actions">
        <button className="primary" onClick={personal}>Shop personal essentials <Icon name="arrow" size={17}/></button>
        <button className="text-button" onClick={everyday}>Explore everyday essentials</button>
      </div>
    </div>
    <div className="campaign-art" aria-hidden="true"><div className="campaign-circle"/><ProductImage image="pads" className="campaign-pads"/><ProductImage image="wash" className="campaign-wash"/></div>
  </section>;
}

const campaigns = [
  { title: 'Personal care. Personal business.', copy: 'Shop your routine without creating an unnecessary online profile.', action: 'Explore personal care', image: 'wash', tone: 'lavender' },
  { title: 'Your everyday essentials. Your everyday privacy.', copy: 'Groceries, snacks and household favourites with less data collection.', action: 'Shop essentials', image: 'oats', tone: 'blue' },
  { title: 'Your basket isn’t everyone’s business.', copy: 'The warehouse receives what to pack. The courier receives where to deliver.', action: 'See how it works', image: 'gift', tone: 'coral' },
  { title: 'Skip the signup. Not the shopping.', copy: 'Browse, shop and order without creating a permanent online account.', action: 'Browse the catalogue', image: 'banana', tone: 'butter' },
] as const;

export function MoreCampaigns({ personal, everyday, about, catalogue }: {
  personal: () => void; everyday: () => void; about: () => void; catalogue: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const campaign = campaigns[selected];
  return <section className="campaign-section" aria-label="More ways to shop">
    <div className={`support-campaign ${campaign.tone}`}>
      <div aria-live="polite"><h2>{campaign.title}</h2><p>{campaign.copy}</p>
        <button className="text-button" onClick={[personal, everyday, about, catalogue][selected]}>{campaign.action} <Icon name="arrow" size={15}/></button>
      </div>
      <ProductImage image={campaign.image}/>
    </div>
    <div className="campaign-nav">{campaigns.map((item, i) => <button key={item.title} aria-label={item.title}
      aria-pressed={selected === i} onClick={() => setSelected(i)}><span/></button>)}</div>
  </section>;
}
