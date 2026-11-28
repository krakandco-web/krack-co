# KRAK&CO.

Next.js App Router storefront with a Supabase commerce backend and optional Razorpay checkout. The storefront runs with sample data when Supabase configuration is absent. When configured, catalogue data comes from Supabase.

## Local development

Use Node.js 24 or later. Run these commands from the project directory. In Windows PowerShell, use `npm.cmd` if script execution is disabled.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Open http://localhost:3000. The database tests apply every migration to embedded PostgreSQL with Supabase role, Auth, and Storage fixtures. The application build uses webpack for compatibility with the original Windows workspace.

## Connect Supabase

1. Create separate Supabase projects for test and production. Copy `.env.example` to `.env.local` for local development. Set the project URL, publishable key and server-only secret key. Set `NEXT_PUBLIC_SITE_URL` to the exact application origin. In a deployed environment this must be the canonical HTTPS URL.
2. Install the Supabase CLI. Run `supabase init` if the checkout lacks a local `supabase/config.toml`, then run `supabase link --project-ref YOUR_PROJECT_REF` and `supabase db push`. The deployable schema lives in `supabase/migrations`. For a local Supabase stack, use `supabase start` and `supabase db reset`. The bundled seed contains development-only products, suppliers and one shipping PIN prefix. Keep it out of remote projects unless explicitly setting up a disposable test environment.
3. Configure Auth with the site URL and allowed redirect URL `/auth/confirm` on that origin, including the password reset callback `/auth/confirm?recovery=1`. Enable email confirmation and configure SMTP. Verify sign-up and password recovery links in test. For cross-device links, use Supabase's token-hash email templates pointing to `/auth/confirm?token_hash={{ .TokenHash }}&type=email` and `type=recovery` respectively. Use the deployed application origin in those URLs.
4. Add approved categories, suppliers, products, variants, inventory and shipping rates in Supabase Studio. Records begin inactive unless explicitly published. Use integer paise, active shipping PIN prefixes and explicit COD eligibility. The most specific matching prefix wins. Upload product imagery to the public `product-media` bucket and set the object path in `product_images`. Only approved public images belong in this bucket.
5. To use `/admin`, create and verify the admin account, then use the Supabase SQL editor to insert the user's UUID into `public.staff_roles` with role `admin`. Verify access with a separate ordinary customer account. Catalogue and shipping configuration are managed in Studio. The app's admin view covers inventory, supplier fulfilments, tracking and COD collection.

## Enable checkout and newsletters

Keep `STORE_CHECKOUT_ENABLED=false` until prices, tax treatment, serviceable PINs, customer notices, and policies have been reviewed. Catalogue prices are treated as consumer prices. The system currently adds only the configured shipping fee. It does not calculate an additional tax or discount at checkout.

- COD can run with only Supabase configured. Enable COD on the shipping rules where it is offered.
- Online payments appear only with all Razorpay variables configured. Use test keys first, enable automatic capture in Razorpay, and register the `payment.captured` webhook at `/api/payments/razorpay`. Use a distinct webhook signing secret. Confirm that captured payments, retries and duplicate notifications reconcile before enabling live keys.
- Set `NEWSLETTER_ENABLED=true` only after publishing consent and privacy information and configuring unsubscribe and sending through your email provider. The application records signup consent. The email provider handles mailing and unsubscribes.
- Configure deployment-level rate limits for the account, quote, order, and newsletter endpoints. Monitor payment webhook failures and unresolved reservations. Configuration and acceptance checks are in [PROGRESS.md](PROGRESS.md).

For payment reconciliation, locate the Razorpay order by the receipt value, which is the storefront order UUID. If a provider order exists, verify it in Razorpay before relinking the payment record. Capture via the webhook or the same database capture RPC after verifying the gateway details. For an abandoned online order, confirm there is no captured or in-flight payment and that the gateway can no longer collect it before releasing stock through `cancel_unpaid_order`. An ambiguous timeout is deliberately left pending. Never manually mark an online payment captured.

## Architecture

The public catalogue uses the Supabase publishable key and row-level security. Auth uses cookie-backed, server-only sessions. Customer addresses and orders are scoped to the authenticated owner. Guest order lookups require a random checkout key and a separate random proof, with only the proof hash stored in the database. The browser keeps the cart. Checkout submits variant IDs and quantities, while PostgreSQL validates stock, delivery and pricing. Transactions create immutable line item snapshots and split fulfilment by supplier. Online orders reserve stock and only confirm after a verified capture. Admin writes use restricted, audited operations.

The approved storefront graphics live in `public/branding`. Original design sources stay in the local project folder.
