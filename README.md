# DataShadow Quick Commerce — Frontend

**Your purchases. Your business.** A mobile-first grocery storefront that runs search, warehouse selection, basket optimization, address extraction and recommendations on the shopper's device.

[Open the live DataShadow storefront](https://storefront-production-cdc6517a.up.railway.app/) · [Companion backend](https://github.com/LuminousMayank/Spectov-buildathon-mayank-be)

## What runs where

```mermaid
flowchart TD
    A["Account-free storefront"] --> B["On-device search, warehouse selection and basket optimization"]
    A --> D["Optional device-local profile and model training"]
    B --> R["Review the fields each recipient needs"]
    R --> W["Warehouse · confirmed items"]
    R --> P["Payment · amount and signed intent"]
    R --> C["Courier · confirmed destination"]
    W --> O["Browser reconstructs the order"]
    P --> O
    C --> O
    D -->|"Explicit opt-in and approval"| L["Learning · bounded numerical update"]
    O --> T["Live timeline and local disclosure receipts"]
```

## Current storefront

The home page leads with personal care and everyday essentials. Search and filter the catalogue locally, add items to **Basket**, and optionally compare substitutions against a private budget. **Orders** shows the fictional fulfilment timeline and **See what was shared**. **Privacy** manages local personalization, saved data, and the separate opt-in for model contributions.

For the hosted demo, choose **Koramangala (560034)** and use **Extract an address from a note → Use fictional note → Extract on this device**. Review what each recipient receives, authorize simulated payment, and confirm delivery. Real payment and fulfilment are outside this demo.

## Run locally

Requires Node.js 24. Start the companion backend on ports `4191`, `4192`, `4193`, and `4195`, then run:

```sh
npm ci
npm run build
npm run preview
```

Open [DataShadow on localhost](http://127.0.0.1:5195/). Stop any prior app on port 5195 first. Use `npm run dev` for editing with Vite. Use the built preview for the service worker and full offline verification.

1. Add products to the basket and optionally compare alternatives against a device-local budget.
2. Use the fictional delivery note, inspect the proposed address, and review what each service receives.
3. Reserve stock, authorize simulated payment, then confirm the courier address. Keep **Orders** open to watch packing, collection, dispatch and delivery in about 40 seconds.
4. Open **Privacy** for **Your shopping. Your rules.** Turn on **Personalize my shopping** to get **Picked for you** suggestions on this device. **Help improve recommendations** is a separate, optional choice, off by default. Prepare a contribution locally and approve sharing separately. Expand **Advanced Privacy Inspector** to inspect the real model, numerical update, aggregation state, and disclosure receipts. Manage searches, recommendation resets, saved orders, and profile deletion in the settings list.

## Verify

```sh
npm run typecheck
npm test
npm run test:coverage
npm run build
```

The coverage command gates at 95% line coverage for TypeScript modules loaded by the test suite. It reports branch and function coverage separately. React screens, browser storage, and live network behavior need browser checks.

## Hosted deployment

The live build uses Railway for the storefront and the four HTTPS recipient origins. The Docker image serves the Vite build on port 8080. Provide `VITE_WAREHOUSE_ORIGIN`, `VITE_COURIER_ORIGIN`, `VITE_PAYMENT_ORIGIN`, and `VITE_LEARNING_ORIGIN` as distinct HTTPS origins at build time. A Netlify configuration is also included for static hosting. The backend must allow the exact storefront origin.

After the public catalogue and built assets are cached, disconnect and reload to verify offline browsing and private search. Inventory reservation, payment and shipping wait for a connection. Product photography is bundled locally.

- [Imagery provenance](docs/assets.md)
