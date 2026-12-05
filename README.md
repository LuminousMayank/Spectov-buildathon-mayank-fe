<div align="center">
  <img src="public/icon.svg" width="64" height="64" alt="DataShadow">
  <h1>DataShadow</h1>
  <p><strong>Some things are just personal.</strong></p>
  <p>Account-free grocery shopping with private search, on-device recommendations, and a checkout that shows who gets what.</p>
  <p><a href="https://storefront-production-cdc6517a.up.railway.app/"><strong>Open the live store ↗</strong></a> · <a href="#try-a-private-checkout">Try a checkout</a> · <a href="https://github.com/LuminousMayank/Spectov-buildathon-mayank-be">Backend repository</a></p>
  <p>
    <a href="https://storefront-production-cdc6517a.up.railway.app/"><img src="public/products/pads.webp" width="135" alt="Period pads"></a>
    <a href="https://storefront-production-cdc6517a.up.railway.app/"><img src="public/products/wash.webp" width="135" alt="Body wash"></a>
    <a href="https://storefront-production-cdc6517a.up.railway.app/"><img src="public/products/avocado.webp" width="135" alt="Fresh avocados"></a>
  </p>
</div>

Built for SpectoV’s **DataShadow Web** challenge, the storefront keeps searches, budget comparisons, delivery-note extraction, and recommendations in the browser. When you place an order, the warehouse, payment service, and courier each get the fields needed for their part.

## Explore the store

| Open | What to try |
| --- | --- |
| [**Storefront**](https://storefront-production-cdc6517a.up.railway.app/#home) | Browse personal care and everyday essentials. Search locally, add items to **Basket**, and compare substitutions against a private budget. |
| [**Orders**](https://storefront-production-cdc6517a.up.railway.app/#orders) | After checkout, follow the fictional parcel from packing to delivery. Expand **See what was shared** for the order’s disclosure receipts. |
| [**Privacy Centre**](https://storefront-production-cdc6517a.up.railway.app/#privacy) | Choose favourites, enable on-device recommendations, or manage saved data. Sharing a model update is a separate opt-in and requires approval for each contribution. |

## Try a private checkout

1. Add an item to **Basket**, continue to delivery, and choose **Koramangala (560034)**.
2. Open **Extract an address from a note → Use fictional note → Extract on this device**. Review the proposed street, city, and PIN.
3. Select **Review what’s shared**. Expand **Fields shared** on each card to see what the recipient receives.
4. Continue with the order, authorize simulated payment, and authorize the delivery address.
5. Open **Orders**. Fictional fulfilment normally completes in about 40 seconds. Once delivery is confirmed, the address is removed from the order view.

Use the built-in fictional note. Checkout simulates payment and fulfilment.

<details>
<summary><strong>Follow the actual requests in Chrome DevTools</strong></summary>

Open **Network → Fetch/XHR**, enable **Preserve log**, and clear the log after the catalogue loads. Search or extract the fictional note first. Then inspect each checkout request’s **Request URL** and **Payload**.

| Recipient | Fields to look for |
| --- | --- |
| Warehouse | Item IDs, quantities, dispatch hub, and request ID. |
| Simulated payment | Amount, currency, and signed intent details. |
| Courier | Confirmed street, city, and PIN. |
| Learning, optional | A bounded numerical model update following separate approval. |

The dispatch hub conveys an approximate delivery area. The original note, search terms, budget, email, and phone stay in the browser during this checkout.

</details>

## How data travels

```mermaid
flowchart LR
    A["Browse and search"] --> B["Browser checks coverage and extracts the address"]
    B --> R["Shopper reviews fields"]
    R -->|Items and hub| W["Warehouse"]
    R -->|Amount and intent| P["Simulated payment"]
    R -->|Confirmed destination| C["Courier"]
    W --> O["Order timeline and disclosure receipts"]
    P --> O
    C --> O
    A --> D["Optional local recommendations"]
    D -->|Separate approval| L["Learning service"]
```

<details>
<summary><strong>Try the offline experience</strong></summary>

Open the built storefront online once so it can cache the app and public catalogue. In Chrome DevTools, switch **Network** to **Offline**, reload, and try a search or update your basket. The browser can use cached public data. Reservation, payment, and delivery wait for a connection.

</details>

<details>
<summary><strong>Run locally and verify</strong></summary>

Use Node.js 24. Start the companion backend on ports 4191, 4192, 4193, and 4195. Run these commands in the frontend repository.

```sh
npm ci
npm run build
npm run preview
```

Open [localhost:5195](http://127.0.0.1:5195/). Use Vite’s development server for editing and the built preview for service-worker and offline checks.

```sh
npm run dev
npm run typecheck
npm test
npm run test:coverage
```

The coverage command enforces 95% line coverage for TypeScript modules loaded by the test suite. React screens, browser storage, and hosted network behavior need browser checks.

</details>

<details>
<summary><strong>Deployment and configuration</strong></summary>

The live storefront and four APIs run on Railway. The Docker image serves the Vite build on port 8080. Set <code>VITE_WAREHOUSE_ORIGIN</code>, <code>VITE_COURIER_ORIGIN</code>, <code>VITE_PAYMENT_ORIGIN</code>, and <code>VITE_LEARNING_ORIGIN</code> to distinct HTTPS origins at build time. Configure the backend to allow the exact storefront origin.

The repo also includes <code>netlify.toml</code> for static hosting. The recipient APIs run separately.

</details>

[Product imagery and typography credits](docs/assets.md) · [Documentation index](docs/README.md)
