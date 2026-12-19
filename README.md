# VHack · Greenery

Greenery combines a crop planner, a produce market, discussions, short courses and an in-app support inbox. The original VHack team is James Wong Yi Ngie, Carmen Lam Kah Man, Chang Qi Le and Fong Mun Wor.

## Start the application

Use Node.js 24 LTS. Run the following from the project directory. No dependencies, external services or provider credentials are required for accounts.

```sh
node server.cjs
```

Open [Greenery](http://127.0.0.1:4173/). Use **Sign in → Create an account**, or try the sample farm as a guest. Stop the server with Ctrl+C. Supply a port as the first argument to change it. Use the numeric loopback address shown in the console.

The default SQLite database lives under `.greenery-data` in the server user's home directory. To select a different location set `GREENERY_DATA_DIR` to a private directory outside the project **before** starting the process. Reuse that directory and port on restart. Do not serve the data directory as web content, include it in source control or share database files.

Use `node server.cjs --demo` for the guest-only preview. A static HTTP host can serve the guest experience as well. Opening the pages directly from disk prevents browser access to fixture data. The preview and full server can run on separate ports.

## What to try

1. Save the example plan in **My farm**. Change the temperature to 18 °C, humidity to Medium and previous crop to Other or none. The first match changes from okra to spinach.
2. Bookmark Local Ginger in **Farm Hub**. A signed-in seller can publish an offer with a price, location and contact number. These details become visible to all signed-in members. Use fictional data for tests. Buyers and sellers arrange trades independently.
3. Open a separate browser profile and create another member. Visit **Community** to share posts, react and reply. Reload to see another member's changes. Members can remove their own entries, and administrators can moderate others.
4. Finish a lesson in **Learning**. The catalog contains six courses, 20 lessons and four quick tutorials.
5. Save a private support draft or submit a ticket. Open **Help & support** again to see replies. A ticket stays inside Greenery. It does not send email.
6. Open the header account link to sign out. Guest records are separate and never imported into an account. **Settings → Reset demo data** clears only this browser's new guest records.

## Operator setup

Register the intended operator normally. With the same data directory selected, run the local command below, replacing the example username with the verified operator's username. Reload the account page to see the administrator controls. No account receives this role automatically.

```sh
node server.cjs grant-admin example_operator
```

For a shared instance, use one Node process behind an HTTPS reverse proxy. Set `GREENERY_ORIGIN` to its exact public HTTPS origin without a trailing slash. Forward the original Host and Origin, restrict the listener to loopback and enforce request limits at the proxy. Keep database and backup access restricted to operators. Test database restore, establish retention and moderation policies and provide an account recovery procedure before opening registration to the public. The app currently has no self-service password recovery. Server requests are rate-limited in memory. A shared proxy address counts as one source for sign-in limits.

## Plans and optional Stripe billing

Saving a plan preference is free. Hosted checkout is **off by default**. For an operator testing the integration, use a Stripe sandbox, configure its customer portal, and inject the following server settings from a deployment secret manager. Keep actual values out of Git and browser code.

| Setting | Purpose |
| --- | --- |
| GREENERY_BILLING | Set to `stripe` to enable the separate checkout controls. |
| GREENERY_ORIGIN | HTTPS public origin used for return links and request checks. |
| STRIPE_SECRET_KEY | Server-only Stripe API credential. |
| GREENERY_GROWTH_PRICE | Recurring monthly MYR price ID for RM9.90. |
| GREENERY_HARVEST_PRICE | Recurring monthly MYR price ID for RM15.90. |

The adapter uses [Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create) and the [customer portal](https://docs.stripe.com/api/customer_portal/sessions/create). It checks the configured price and queries subscription status from the provider on demand. A return URL never grants a paid entitlement. The plans are illustrative. Premium service fulfillment, feature restrictions, automated invoice reconciliation and production payment verification are outside this build. Keep live billing disabled until the operator has validated the provider setup and can deliver the listed benefits.

## Weather and recommendations

**Get weather** sends an entered town to [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) and its coordinates to [Open-Meteo](https://open-meteo.com/) for current conditions. Confirm the returned town. Manual entry works offline when the server is running.

Temperature fit takes priority, then soil and humidity. Ties favour a different crop from the previous one. Humidity is low below 40%, medium below 70% and high otherwise. These illustrations use Greenery's three original crop examples. Seek local guidance before making planting decisions.

## Tests

```sh
node --test records-test.cjs
node smoke.cjs ../tools/node_modules/playwright-core
node accounts-test.cjs ../tools/node_modules/playwright-core
```

Browser suites require installed Google Chrome and Playwright Core 1.56.1. Replace the second argument with a path to that package or omit it when resolvable from the project. Guest tests use a temporary loopback server and simulated weather. Account tests create isolated Chrome profiles, disposable credentials and an in-memory database. The billing tests use a simulated provider. See [REVIEW.md](REVIEW.md) for evidence and remaining release checks.
