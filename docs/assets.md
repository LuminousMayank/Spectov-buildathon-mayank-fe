# Imagery and typography

The landing page and shop share `public/products/grocery-hero.webp`, generated using the built-in imagegen tool and compressed locally to WebP. It is an illustrative grocery scene, not a photograph of a real delivery.

## Hero prompt

Use case: photorealistic-natural. Asset type: widescreen grocery website hero photograph. One real-looking reusable charcoal canvas grocery tote full of fresh groceries sitting on a dark charcoal kitchen counter, crisp red vine tomatoes, ripe bananas, leafy carrot tops and one baguette peeking out, no other bags, one dominant subject. Bag occupies right half of wide frame, left half quiet dark textured kitchen wall for website headline. Premium editorial still life, believable folds in thick canvas, condensation on tomatoes, strong natural window light from upper right, distant softly blurred kitchen, grounded counter foreground, deep graphite shadows, natural food colors. No text, no labels, no logo, no UI. Wide 3:2 image. Save output for use in local website.

## Product photographs

Pack photographs are bundled locally for this buildathon demo. Product names are mirrored in the frontend and backend catalog fixtures; prices, stock, checkout, and delivery remain simulated. Brands do not imply a partnership. Original downloaded files are retained under `.deck-build/product-photo-sources/`.

| Asset | Source |
| --- | --- |
| milk.webp | [Amul Taaza / BigBasket](https://www.bigbasket.com/pd/40090894/amul-taaza-500-ml-pouch/) |
| butter.webp | [Amul butter](https://tacking-service.store.shoopy.in/products/amul-salted-butter-09am09pm-100-gram-SKU-0664) |
| chips.webp | [Lay’s / Blinkit](https://blinkit.com/prn/lays-classic-salted-potato-chips-40-g/prid/57435) |
| bingo.webp | [Bingo / KPN Fresh](https://www.kpnfresh.com/bingo-salt-sprinkled-potato-chips/p/10006760) |
| oats.webp | [Quaker / Hipermart](https://www.hipermart.in/products/quaker-oats-jar-500g-500g-SKU-7652) |
| saffola.webp | [Saffola / BigBasket](https://www.bigbasket.com/pd/268690/saffola-rolled-oats-100-natural-500-g-pouch/) |
| juice.webp | [Tropicana / Blinkit](https://blinkit.com/prn/tropicana-orange-delight-juice/prid/406233) |
| real-juice.webp | [Real / Apollo Pharmacy](https://www.apollopharmacy.in/otc/real-orange-200-ml) |
| wash.webp | [Dove photograph / BBAssets](https://www.bbassets.com/media/uploads/p/l/30003364_14-dove-deeply-nourishing-body-wash.jpg) |
| rice.webp | [Daawat / Dalchinii](https://dalchinii.ch/products/daawat-original-basmati-rice-1-kg) |
| pads.webp | [Whisper / HungLongMart](https://hunglongmart.vn/bang-ve-sinh-whisper-sanitary-pad-10pads) |
| test.webp | [Prega News / Wellness Forever](https://www.wellnessforever.com/product/prega-news-preg-test) |
| vitamin.webp | [Supradyn photograph / Flipkart](https://www.flipkart.com/q/supradyn-multivitamin) |
| cleaner.webp | [Lizol / ePharma](https://epharma.com.bd/en/health-accessories/hygiene/lizol-floor-cleaner-500ml-citrus-disinfectant-surface-cleaner-140244) |
| tissue.webp | [Origami / Blinkit](https://blinkit.com/prn/origami-klassic-toilet-roll-2-ply-pack-of-2/prid/485853) |
| gift.webp | [Cadbury / BigBasket](https://www.bigbasket.com/pd/40131785/cadbury-celebrations-premium-collection-assorted-chocolates-rich-taste-delicious-281-g/) |

The banana, avocado, and tomato tiles retain the previous generated studio photographs. Category thumbnails reuse the catalog assets.

## Typography

Syne, weights 400 and 700, is bundled in `public/fonts/` from Google Fonts. The full-size headline comparison used Space Grotesk, Syne, Outfit, Manrope, and Sora. The comparison is retained at `.deck-build/type-study/index.html`; only the chosen family ships with the app.

## Design reference

[9 moves from Claude slop to a real website](https://www.murphmaxxing.com/vault/9-moves-claude-slop-to-real-website): dominant subject, three-color interface, one family with two weights, tight large headline tracking, and concrete product copy.
