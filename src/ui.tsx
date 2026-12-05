import type { ReactNode } from 'react';
import type { Category, Product } from '../fixtures/catalog.ts';
import { categories } from '../fixtures/catalog.ts';

const icons = {
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  search: 'm21 21-5-5m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  bag: 'M5 8h14l1.5 13h-17L5 8Zm4 1V6a3 3 0 1 1 6 0v3',
  shield: 'm12 22 1.5-.6C18 19.5 20 16 20 12V6l-8-4-8 4v6c0 4 2 7.5 6.5 9.4l1.5.6Zm-3-10 2 2 4-5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  home: 'm3 10 9-7 9 7v11h-6v-7H9v7H3z',
  receipt: 'M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  chevron: 'm8 10 4 4 4-4',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  card: 'M3 5h18v14H3zM3 10h18M7 15h3',
  box: 'M3 7 12 3l9 4v10l-9 4-9-4V7Zm0 0 9 5 9-5m-9 5v9',
  leaf: 'M20 4c-8-1-15 3-15 10a5 5 0 0 0 5 5c7 0 11-7 10-15ZM4 21l10-10',
  sliders: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  trash: 'M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6',
  wifi: 'M2 9a16 16 0 0 1 20 0M5 13a11 11 0 0 1 14 0M9 17a5 5 0 0 1 6 0m-3 4h.01',
};
export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]}/></svg>;
}
export const money = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR',
  maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
export function ProductImage({ image, className }: { image: string; className?: string }) {
  return <img className={className} src={`/products/${image}.webp`} loading="lazy" alt="" width="300" height="300" />;
}
export function CategoryRail({ choose, current }: { current?: Category; choose: (category: Category) => void }) {
  return <div className="category-rail">{categories.map(([key, name, image]) =>
    <button className={current === key ? 'category selected' : 'category'} key={key} aria-pressed={current === key} onClick={() => choose(key)}>
      <span className="category-image" ><ProductImage image={image}/></span><span>{name}</span>
    </button>)}</div>;
}
export function Quantity({ count, limit, change, label }: {
  count: number; limit: number; change: (value: number) => void; label: string;
}) {
  if (!count) return <button className="add-button" disabled={limit < 1} aria-label={`Add ${label}`} onClick={() => change(1)}>Add <Icon name="plus" size={15}/></button>;
  return <div className="quantity"><button aria-label={`Remove one ${label}`} onClick={() => change(count - 1)}><Icon name="minus" size={16}/></button>
    <span aria-live="polite">{count}</span><button aria-label={`Add one ${label}`} disabled={count >= limit}
      onClick={() => change(count + 1)}><Icon name="plus" size={16}/></button></div>;
}
export function Products({ items, quantity, stock, change, view }: {
  items: Product[]; quantity: Record<string, number>; stock: Record<string, number>;
  change: (product: Product, value: number) => void; view: (product: Product) => void;
}) {
  return <div className="product-grid">{items.map(product => <article className="product" key={product.id}>
    <button className="product-picture" onClick={() => view(product)} aria-label={`Details for ${product.name}`}><ProductImage image={product.image}/></button>
    <div className="product-copy"><button className="product-name" onClick={() => view(product)}>{product.name}</button>
      <p>{product.size} · {product.brand}</p>
      <div className="product-footer"><strong>{money(product.pricePaise)}</strong>
        {(stock[product.id] ?? 0) < 1 && !quantity[product.id] ? <span className="muted small">Out of stock</span>
          : <Quantity count={quantity[product.id] ?? 0} limit={Math.min(20, stock[product.id] ?? 0)}
            change={value => change(product, value)} label={product.name}/>}</div></div>
  </article>)}</div>;
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onClick={close}><section className="modal" role="dialog" aria-modal="true"
    aria-label={title} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') close(); }}>
    <header><h2>{title}</h2><button autoFocus className="icon-button" aria-label="Close" onClick={close}><Icon name="close"/></button></header>
    {children}</section></div>;
}
export function Heading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>;
}
