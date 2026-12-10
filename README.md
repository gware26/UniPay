# UniPay Ethiopia

Hackathon prototype for a **common campus payment experience** across participating financial service providers. UniPay is an application layer — not a bank, wallet, payment gateway, or national switch.

**Tagline:** One Payment Identity. Multiple Providers. Customer-Controlled Payments.

**Mode:** All money movement in this repository is **DEMO / SIMULATED**. No real funds, CBE, Telebirr, Rafiki, or Interledger packets are used.

## Problem

At Jimma University, a student may hold funds with one provider while a cafeteria or campus shop prefers another. Checkout then depends on extra transfers, cash, change, or screenshot confirmation. Existing national infrastructure (such as EthSwitch / Ethiopay) already addresses parts of interoperability; UniPay explores a shared **request → resolve → quote → customer authorization → confirmation** experience on top of participating providers.

## Proposed solution

1. Merchant creates an amount-specific payment request and receives a QR code and payment link.
2. Customer scans or opens the link (the QR **identifies the request**; it is not a payment network).
3. Customer selects a **simulated** payment source.
4. A quote shows receive amount, an illustrative configurable demo fee, and total debit.
5. Customer reviews the **Safe-Pay Shield** summary and explicitly approves. UniPay never collects PINs or OTPs.
6. A `SimulatedProviderAdapter` processes the payment. The merchant is marked **Paid** only after that backend confirmation.

Primary demo scene: **Abebe Kebede** (simulated CBE source) pays **150 ETB** to **Jimma University Cafeteria** (Telebirr-connected demo destination identity).

## Main features

- Public landing page, architecture & Group 4 team overview, and two-minute quick demo
- Merchant dashboard: create request, live-updating QR card, copyable link, pending & transaction monitor
- Customer dashboard: scan QR (camera, image upload, or manual link), 1-click seeded 150 ETB sample request, provider selection, filtered history
- Assisted-access prototype (`/assisted`): trusted campus shop/pharmacy lookup and Safe-Pay Shield read-aloud check in English, Amharic, and Afaan Oromo with zero PIN sharing
- Safe-Pay Shield review (with English / Amharic / Afaan Oromo preview copy), explicit consent, processing spinner, success / failure / cancel outcomes, and printable receipt
- Duplicate-payment idempotency protection (`409 Conflict`)
- Provider simulation environment (`/simulator`): configurable demo fee, settlement delay, success/failure toggle, simulated event log, and demo reset
- Visible demo disclaimer on every layout

## Technology stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Lucide icons, `qrcode.react`, `html5-qrcode` |
| Backend | Node.js, Express, TypeScript (`tsx`), Zod validation |
| Data | JSON file store (`server/data/store.json`) |
| Payments | Modular `PaymentProvider` interface + `SimulatedProviderAdapter` |

## System architecture

```mermaid
flowchart LR
  MerchantUI[Merchant UI] --> API[Express API]
  CustomerUI[Customer UI] --> API
  SimulatorUI[Simulator UI] --> API
  API --> Services[Modular Payment Services]
  Services --> SM[Payment State Machine]
  SM --> Store[JSON Store]
  Services --> Adapter[PaymentProvider / SimulatedProviderAdapter]
  Adapter -->|"not live"| Future[Future Open Payments / Rafiki / ILP]
```

```
CREATED → RESOLVED → QUOTED → AWAITING_AUTHORIZATION → AUTHORIZED → PROCESSING → SUCCEEDED
PROCESSING → FAILED
CREATED | RESOLVED | QUOTED | AWAITING_AUTHORIZATION → CANCELLED
```

Backend modules in `server/src/`:
- `providers/PaymentProvider.ts` & `providers/SimulatedProviderAdapter.ts`: provider adapter boundary
- `services/payments.ts`: `PaymentRequestService`, `QuoteService`, `AuthorizationService`, `PaymentProcessingService`, `TransactionService`, `NotificationService`, and `PaymentServices` facade
- `stateMachine.ts`: strict state-transition validation
- `store.ts` & `seed.ts`: local JSON persistence and seeded Jimma University demo data (including `pr_sample_lunch150`)

## Payment-flow explanation

1. `POST /api/payment-requests` creates a request and a **simulated incoming payment** resource (`assetCode: ETB`, `assetScale: 2`).
2. `POST /api/payment-requests/:id/resolve` resolves the merchant Payment Pointer and request details.
3. `POST /api/payment-requests/:id/quote` builds a **simulated quote** (receive amount + configurable demo fee).
4. `POST /api/payments/:id/authorize` records explicit customer approval (`AUTHORIZED`, or `CANCELLED` if declined). With `autoProcess: false`, `POST /api/payments/:id/process` executes `SimulatedProviderAdapter`, or `authorize` can run both sequentially.
5. `GET /api/payments/:id/status` and merchant polling return the backend-confirmed state. **Paid is never inferred on the client.**

## Open Payments, ILP, and Rafiki

| Concept | Role in a real system | Role in this prototype |
| --- | --- | --- |
| Payment Pointer | HTTPS wallet address / `$wallet.provider/user` | Demo pointers such as `$unipay.demo/ju-cafeteria` |
| Incoming payment | Recipient invoice resource | Stored object created with the merchant request |
| Quote | Debit vs receive, fees, asset scale | Local quote with configurable `feeEtb` |
| Outgoing payment | Sender execution after consent | Created only after Approve |
| GNAP / IdP | Provider-hosted interactive consent | Approve / Cancel only — **no PIN or OTP** |
| Interledger | STREAM packets between ledgers | Not implemented; documented as future routing |
| Rafiki | Open Payments / ILP node software | Not installed; `SimulatedProviderAdapter` is a stand-in |

## What is implemented / simulated / future

- **Implemented:** Full UI journeys, REST API, strict state machine, JSON persistence, QR generation, camera/file/manual scan, duplicate protection, configurable fee & delay, event log, demo reset.
- **Simulated:** Provider identities (CBE, Telebirr, test wallet), incoming/quote/outgoing resources, GNAP-style consent, settlement delay, receipts, and webhook-like event stream.
- **Requires future integration:** Licensed Open Payments HTTP APIs, provider-hosted GNAP/IdP consent, Rafiki nodes, ILP STREAM routing, live ETB settlement, NBE regulatory approval, and live assisted-access agent float workflows.

## Installation

Requires Node.js 20+.

```bash
cd "c:\Users\gware\Documents\Hacktons\the demo"
copy .env.example .env
npm run install:all
```

## Run

```bash
npm run dev
```

- Client: `http://localhost:5173`
- API: `http://localhost:4000/api/health`

To run the API verification script while the server is running:

```bash
node scripts/api-check.mjs
```

## Demo walkthrough (about two minutes)

1. Open **Quick demo** (`/demo`) or **Merchant** (`/merchant`).
2. Create a **150 ETB / Lunch** request for Jimma University Cafeteria (or use the seeded `pr_sample_lunch150` sample).
3. Copy the payment link, scan the QR, or click **Open as customer**.
4. Select **CBE — Simulated provider** and review the quote + Safe-Pay Shield summary.
5. Click **Approve payment** (no PIN or OTP). Wait for the simulated processing state.
6. Confirm **Demo payment succeeded**, open the printable receipt, and check **Merchant** status updated to **Paid**.
7. Click **Test duplicate protection** on the result screen to verify `409 Conflict` duplicate blocking.
8. Open **Simulator** (`/simulator`) to adjust the demo fee, toggle **Failure (Provider decline)**, inspect simulated events, or **Reset demo data**.

## Known limitations

- No live FSP integration, real-money movement, KYC, or NBE authorization.
- Camera QR scan depends on browser permissions; image upload and manual link entry are included as fallbacks.
- Single demo customer/merchant session (no production authentication system).
- Local JSON file store is for single-instance demo use only.
- Amharic and Afaan Oromo localization is structured in `client/src/i18n.ts` (Safe-Pay Shield preview implemented; full-page translations are future work).

## Environment

See `.env.example`: `PORT`, `CLIENT_ORIGIN`, `PUBLIC_APP_URL`, `DEMO_FEE_ETB`, `DEMO_PROCESS_DELAY_MS`. Do not commit secrets; this demo has none.
