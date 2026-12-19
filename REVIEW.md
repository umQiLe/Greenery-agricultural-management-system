# Greenery review and delivery plan

Baseline [f362152](https://github.com/umQiLe/VHack/commit/f362152828553ca7be860db69c2340636d2fa32d) on main. The original README describes a static site served over HTTP. Keep that deployment path and test with fictitious data.

## Findings and plan

| Priority | User experience on main | Change and acceptance check |
| --- | --- | --- |
| P0 | A valid farm submission reloads the page. The same crops appear for different inputs. | Validate before rendering. Compare two farms, inspect reasons, refresh and check saved results. |
| P0 | Weather code runs on pages without weather controls. Provider access is embedded in the client. | Isolate weather, remove the embedded dependency, handle failure, retain manual inputs. Rotate the old credential separately. |
| P0 | Every product opens Fuji Carrot. Offers mix products, cancellation adds invalid data, and clearing can resurrect rows. | Keep the selected product in the URL. Validate, save, cancel and remove offers independently. |
| P1 | Search can break the community footer. Reactions can hit the wrong post. | Test empty results, new posts, reactions and replies after reload. |
| P1 | Course links and buttons fail, nested navigation breaks, and some phones lose the menu. | Use a shared responsive header, six distinct courses and persisted lesson progress. |
| P1 | Visitors see someone else's name. Settings, pricing and support suggest actions that never happen. | Use a local demo profile, reversible plan preview and draft export. Never imply delivery or billing. |
| P2 | Placeholder copy, fake statistics and dead links obscure the working tools. | Replace with direct entry points, concise explanations and an explicit demo boundary. |

## Verification plan

Run the site on loopback. Test fresh and returning visitors with dummy data at phone and desktop widths. Exercise validation, failed requests, navigation, product isolation, keyboard actions, local persistence and reset. Review the changes with the gstack pre-landing checklist, repair reproducible findings, and retest. Keep sensitive originals outside diff output.

## First release boundary at a09cefd

The static version is a shared-device demonstration. Real accounts, multi-user moderation and exchange, provider-backed messaging and checkout require product decisions and a backend. Treat crop matches as examples based on the three original crop cards, not agronomic advice.

## Pre-Landing Review of the guest experience

PR type: mixed

Three subagents reviewed and implemented separate areas. The final review used the official [gstack review skill](https://github.com/garrytan/gstack/tree/main/review), its two-pass checklist and the review-precision TypeScript library under Node. The installed gstack CLI and outside-voice runner were unavailable. The library received an explicit selection of 34 changed files at the local origin/main baseline. Historical account UI and the retired weather script were excluded from the diff. No review was sent to a third-party model.

### Gate edits

Both verified blockers were fixed and covered in smoke.cjs.

- **farm.js, line 79** — saving during a pending weather request cancelled the fetch but left the lookup status running indefinitely. The submit handler now explains which conditions were used.
- **app.js, line 108** — a confirmed reset could leave an earlier saved draft visible in another tab. The other tabs now refresh after the demo storage index is removed. Settings explains the effect on unsaved changes.

### Edge-case audit and verification

- Headless Chrome passed 13 page routes at widths 320, 375, 768 and 1366. The suite checks internal link targets, duplicate IDs, overflow, browser exceptions and resource failures.
- Covered invalid farm inputs, a zero temperature, two different top crop matches, a missing town, malformed weather data, a delayed response and manual conditions. A separate live provider check returned °C, %, and km/h for the example town.
- Confirmed plan selection, whitespace validation, profile persistence, support draft download and deletion, offer cancellation and removal, product isolation, invalid product/course IDs, cross-tab reply preservation, all 20 lessons and reset.
- Scoped whitespace checks and Node syntax checks passed. The live demo uses fictional records. No payment, outbound support ticket or public post was made.

## Second release · shared accounts and persistence

This update adds a Node.js and SQLite service with local guest fallback. The first release's account limitation applies only to static hosting and guest mode. Private records carry per-user revisions. Members share published offers, posts and replies. Administrators can moderate posts and offers, answer tickets and mark them closed. An explicit local operator command grants the role. The site has no default administrator.

### Review and tests

- Used the gstack review checklist and review-precision library on the scoped update. The complete gstack CLI was unavailable. The checklist covered data preservation, boundary checks, concurrent changes, frontend and test coverage.
- The original Chrome run with two disposable accounts caught a support inbox failure. Both joined tables defined the sort column. A standalone SQLite test reproduced the issue. The ticket query now orders by the qualified ticket columns. The regression runs in records-test.cjs.
- The full account rerun passed registration, sign-out, sign-in, saved farm and course restoration, stale preference rejection, private bookmarks, member-visible offers, reactions, replies, ownership enforcement, ticket isolation, administrator replies, closure and moderation. It used two separate browser profiles and an in-memory database.
- The guest suite passed all 14 routes at 320, 375, 768 and 1366 pixels. Four direct tests passed for inbox ordering and privacy, record validation and conflicts, moderation and the simulated subscription provider.
- A fresh disk-backed instance started on loopback. The public home page and signed-out account state were verified. A production deployment, database restore and live payment were not performed.

### Release boundaries

1. Revoke or rotate the retired OpenWeather credential through the provider. The rewrite cannot remove copies in Git history.
2. The shared backend targets a single Node process. The current lists show the latest 200 discussions, 250 offers per product and 250 tickets with open items first. Incoming changes appear on refresh. Plan pagination and backup testing before scaling.
3. Billing is disabled by default. Checkout, customer portal and status lookup were tested with a simulated provider only. Confirm pricing, benefits, fulfillment, service terms, refund handling and provider configuration before accepting payments.
4. Publish behind HTTPS only after checking operator access, privacy and retention policies, abuse controls, customer recovery and monitoring. Obtain local agronomy review before using illustrative matches as planting advice.
