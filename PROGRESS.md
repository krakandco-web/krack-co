# KRAK&CO. backend progress

The approved storefront now has a Supabase integration for catalogue, variants, customer sessions, default addresses and order history. The storefront is usable in preview mode before configuration. COD and optional Razorpay payments use a server checkout with delivery quotes, supplier-level fulfilments and inventory locking. The admin page controls stock, shipment status, tracking and COD collection. Catalogue and shipping data are configured through Supabase Studio. The newsletter stores opt-in consent only when explicitly enabled.

## Main relationships

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : owns
  AUTH_USERS ||--o| ADDRESSES : owns
  AUTH_USERS o|--o{ ORDERS : places
  AUTH_USERS ||--o| STAFF_ROLES : holds
  CATEGORIES ||--o{ PRODUCTS : categorizes
  COLLECTIONS o|--o{ PRODUCTS : groups
  SUPPLIERS ||--o{ PRODUCTS : supplies
  PRODUCTS ||--o{ PRODUCT_IMAGES : displays
  PRODUCTS ||--o{ PRODUCT_VARIANTS : offers
  PRODUCT_VARIANTS ||--o| INVENTORY : tracks
  PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : references
  ORDERS ||--|{ ORDER_FULFILLMENTS : splits
  ORDER_FULFILLMENTS ||--|{ ORDER_ITEMS : contains
  SUPPLIERS ||--o{ ORDER_FULFILLMENTS : ships
  ORDERS ||--|| PAYMENTS : records
```

## Checkout flow

1. The browser submits the selected variants, quantities, postal code and requested payment method.
2. The server calls the database quote function. The database resolves the shipping rule and prices in paise.
3. The customer confirms the total. The database locks inventory rows, reprices, rejects stale totals, and creates the order, items, payment and one fulfilment per supplier. The checkout key and request fingerprint prevent duplicate orders.
4. COD confirms and deducts stock immediately. An online order reserves stock. Razorpay must confirm capture before stock is consumed and fulfilment can start.
5. Admin staff move supplier shipments through processing, shipped and delivered. The order is fulfilled only when each shipment is delivered. Audit records track these changes.

## Before launch

- Connect a test Supabase project and perform a full hosted Auth, PostgREST, Storage and RLS smoke test. The local database tests do not run those hosted services.
- Enter approved merchandise, images and inventory. Confirm supplier contacts, shipping coverage, taxes, COD handling, refund policy, and verified support channels.
- Test Razorpay test-mode payment, failure, retry and webhook delivery. Set up a process to reconcile unresolved reservations and handle cancellations and refunds from the payment dashboard.
- Verify the target deployment domain and environment. Configure rate limiting and operational monitoring.
- The shopping cart remains browser-local. Guest orders can be checked in the submitting browser tab. Cloud cart sync, guest order claim, promotion codes, customer reviews, automated refunds, automated reservation expiry, email notifications, shipping carrier integrations and reporting remain separate features.
