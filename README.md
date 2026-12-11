# UniPay Ethiopia — A Unified Payment Coordination and Interoperability Platform

**Tagline:** One Connected Payment Ecosystem. *(Different financial providers. One connected payment experience.)*

> **Prototype Disclaimer:** UniPay Ethiopia is a prototype demonstration. Payment providers and transactions shown in this environment are simulated unless explicitly identified as real, approved integrations. UniPay is not a bank, does not hold customer deposits, and does not replace EthSwitch, EIPS, Chapa, or licensed institutions.

---

## 1. Project Vision & Ecosystem Positioning

UniPay connects three participants in one coordinated campus ecosystem (**UniPay Campus**):

- **Customers:** Choose a supported funding source (**Demo Bank A** or **Demo Wallet B**), review amounts and illustrative fees, explicitly authorize payment (zero PINs or OTPs), and receive digital receipts.
- **Merchants:** Create payment requests, generate QR codes and links, monitor pending/failed/confirmed payments, view daily & monthly summaries, filter transactions, and reconcile multi-channel payments in one place.
- **Financial Service Providers:** Connect via a common `PaymentProvider` adapter interface (`ProviderRegistry`, `DemoBankAAdapter`, `DemoWalletBAdapter`) designed for future approved integrations.

### Coexistence with EthSwitch / EIPS

EthSwitch already operates national payment infrastructure in Ethiopia (including instant payments, interoperable QR, Request-to-Pay, and an announced interoperable merchant portal), alongside aggregators like Chapa and Santim Pay. UniPay does not claim to replace EthSwitch; it explores a unified customer payment journey, Open Payments-compatible developer adapters, and campus merchant reconciliation on top of participating rails.

---

## 2. System Architecture

```text
CUSTOMER APPLICATION (React SPA)
        │
MERCHANT DASHBOARD (React SPA)
        │
        ▼
     UNIPAY API (Express + Zod)
        │
 PAYMENT COORDINATION (State Machine + Services)
        │
 PROVIDER ADAPTER LAYER (ProviderRegistry)
       /             \
      /               \
 DemoBankAAdapter   DemoWalletBAdapter
      \               /
       \             /
  EXTERNAL PAYMENT INFRASTRUCTURE
  (Simulated in v1; future approved Open Payments / Rafiki / EthSwitch)
```

```mermaid
flowchart LR
  CustomerUI[Customer & Assisted UI] --> API[Express Coordination API]
  MerchantUI[Merchant & Reconciliation UI] --> API
  API --> Coord[PaymentServices & State Machine]
  Coord --> Store[Data Store]
  Coord --> Reg[ProviderRegistry]
  Reg --> BankA[DemoBankAAdapter]
  Reg --> WalletB[DemoWalletBAdapter]
  BankA -. future approved rail .-> Ext[Open Payments / ILP / EthSwitch]
  WalletB -. future approved rail .-> Ext
```

### Payment Lifecycle State Machine

```text
CREATED → RESOLVED → QUOTED → AWAITING_AUTHORIZATION → AUTHORIZED → PROCESSING → SUCCEEDED
PROCESSING → FAILED
CREATED | RESOLVED | QUOTED | AWAITING_AUTHORIZATION → CANCELLED
CREATED | RESOLVED | QUOTED | AWAITING_AUTHORIZATION | AUTHORIZED → EXPIRED
```

---

## 3. UI/UX Identity & Localization

- **Warm Ethiopian Modern** dark interface (`#121110` background, `#1F1B18` surfaces, `#F59E0B` warm gold accent, `#10B981` emerald secondary accent, `#F9FAFB` primary text).
- Full **English & Amharic (`አማርኛ`)** bilingual switcher (`Inter` + `Noto Sans Ethiopic`) covering navigation, landing, authentication, checkout, receipts, merchant POS, sandbox controls, and profile settings.
- **Ethiopian `+251` Phone Support** with E.164 normalization across registration and account profile settings (`/profile`).

## 3. Open Payments, ILP, and Rafiki Distinction

| Layer | Role | Status in This Prototype |
| --- | --- | --- |
| **Open Payments** | Standardized payment communication (Payment Pointers, Incoming Payments, Quotes, Outgoing Payments) | Modeled as typed resources and service steps |
| **Interledger Protocol (ILP)** | Value transfer protocol between connected payment networks | Architectural reference only (no live ILP routing) |
| **Rafiki** | Open-source software implementing Open Payments and ILP | Optional future foundation; not required locally |
| **EthSwitch / EIPS** | Existing Ethiopian national instant payment infrastructure | External system to complement via future approved integration |
| **UniPay** | Application, coordination engine, reconciliation UI, and adapter layer | Implemented locally with `DemoBankAAdapter` & `DemoWalletBAdapter` |

---

## 4. Data Schema (JSON Store / Vercel Blob & Relational SQL Blueprint)

Persisted locally in `server/data/store.json` and on Vercel Serverless via **Private Vercel Blob** (`BLOB_READ_WRITE_TOKEN`) behind `JsonStore` (`sync()` / `flush()`). Relational schema for PostgreSQL / SQLite migration:

```sql
CREATE TABLE providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  kind TEXT NOT NULL,          -- 'bank' | 'mobile_money' | 'test_wallet'
  adapter_name TEXT NOT NULL,
  simulated BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE merchants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  payment_pointer TEXT UNIQUE NOT NULL,
  destination_provider_id TEXT NOT NULL REFERENCES providers(id)
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  campus TEXT NOT NULL,
  payment_pointer TEXT UNIQUE NOT NULL,
  default_provider_id TEXT NOT NULL REFERENCES providers(id)
);

CREATE TABLE payment_requests (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  customer_id TEXT REFERENCES customers(id),
  source_provider_id TEXT REFERENCES providers(id),
  amount_etb NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'ETB',
  description TEXT NOT NULL,
  merchant_reference TEXT NOT NULL,
  status TEXT NOT NULL,
  settlement_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  processed_at TIMESTAMPTZ
);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  payment_request_id TEXT UNIQUE NOT NULL REFERENCES payment_requests(id),
  merchant_id TEXT NOT NULL REFERENCES merchants(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  source_provider_id TEXT NOT NULL,
  destination_provider_id TEXT NOT NULL,
  receive_amount_etb NUMERIC(12,2) NOT NULL,
  debit_amount_etb NUMERIC(12,2) NOT NULL,
  fee_etb NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL,        -- 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
  reconciled BOOLEAN NOT NULL DEFAULT FALSE,
  reconciled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL
);
```

---

## 5. REST API Documentation

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health & registered `ProviderRegistry` adapters |
| `GET` | `/api/demo` | Initial seeded merchants, customers, providers, sample request, and config |
| `POST` | `/api/auth/login` | Email + scrypt password login (or seeded demo shortcut), returning HMAC session token (rate-limited) |
| `POST` | `/api/auth/register` | Register Customer or Merchant (`PENDING_REVIEW`) with `+251` phone normalization (rate-limited) |
| `POST` | `/api/auth/demo` | Instant evaluator login for seeded Customer / Merchant demo accounts (`Demo@123`) |
| `GET` | `/api/auth/me` | Verify active Bearer session token |
| `POST` | `/api/auth/logout` | Record sign-out audit event |
| `POST` | `/api/auth/forgot-password` | Issue 15-minute SHA-256 sandbox recovery token for registered non-demo accounts (rate-limited) |
| `POST` | `/api/auth/reset-password` | Reset password with valid sandbox recovery token (rate-limited) |
| `PATCH` | `/api/account/profile` | Authenticated profile & `+251` phone / provider update |
| `GET` / `POST` | `/api/customers` | List or register a demo customer profile |
| `GET` / `POST` | `/api/merchants` | List or register a merchant profile |
| `GET` | `/api/merchants/:id/summary` | Daily, monthly, and per-provider channel summary |
| `GET` | `/api/merchants/:id/transactions` | Filterable by `providerId`, `status`, `q`, `minAmount`, `dateFrom`, `dateTo` |
| `POST` | `/api/transactions/:id/reconcile` | Persist transaction reconciliation flag (`{ reconciled }`) |
| `GET` | `/api/providers/compatibility` | Verify source-to-destination route interoperability (`UNSUPPORTED_ROUTE` vs compatible) |
| `GET` | `/api/voice/capabilities` | Report active ASR/TTS capabilities & multilingual voice guardrails |
| `POST` | `/api/voice/interpret` | Structured intent parser across English, Amharic & Afaan Oromo (non-authorizing) |
| `POST` | `/api/payment-requests` | Create merchant payment request + simulated incoming payment (merchant-scoped) |
| `GET` | `/api/payment-requests/:id` | Hydrated request details (expires automatically past `expiresAt`) |
| `POST` | `/api/payment-requests/:id/resolve` | Resolve Payment Pointer for a customer (customer-scoped) |
| `POST` | `/api/payment-requests/:id/quote` | Retrieve quote from selected provider adapter |
| `POST` | `/api/payment-requests/:id/cancel` | Cancel request before completion (`feeEtb = 0`) |
| `POST` | `/api/payments/:id/authorize` | Explicit customer consent (`autoProcess: false` stops at `AUTHORIZED`) |
| `POST` | `/api/payments/:id/process` | Execute authorized payment through `ProviderRegistry` |
| `GET` | `/api/payments/:id/status` | Poll backend payment status |
| `GET` | `/api/receipts/:id` | Digital receipt payload for owning customer or merchant |
| `GET` | `/api/events` | Audit & simulated Open Payments event log |
| `PATCH` | `/api/demo/config` | Configure `defaultOutcome`, `feeEtb`, `processDelayMs` |
| `POST` | `/api/demo/reset` | Reset sandbox state to initial seed |

---

## 6. Installation, Startup & Testing

Requires Node.js 20+.

```bash
cd "c:\Users\gware\Documents\Hacktons\the demo"
copy .env.example .env
npm run install:all
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Quick Start Walkthrough:** `http://localhost:5173/demo`
- **API Health:** `http://localhost:4000/api/health`

### Production Build & Automated API Verification

```bash
npm run build
```

With the server running (`npm run dev` or `node server/dist/index.js`):

```bash
node scripts/api-check.mjs
```

`scripts/api-check.mjs` verifies end-to-end prototype behavior:
1. `150 ETB` payment via **Demo Bank A** (`DemoBankAAdapter`) and balance consistency
2. Second payment via **Demo Wallet B** (`DemoWalletBAdapter`) with unified merchant summary
3. Simulated provider failure (`FAILED`) and request expiration (`EXPIRED`)
4. Pre-authorization cancellation (`CANCELLED` with zero fee)
5. Transaction filtering (`providerId`, `status`, `minAmount`, `dateFrom`, `dateTo`) & persistent reconciliation
6. Duplicate payment rejection (`409 Conflict`)
7. Role-based access control (`401` / `403`), cross-account IDOR protection, `+251` Ethiopian phone validation, `/api/account/profile` updates, and sandbox password recovery (while keeping seeded demo credentials protected)
8. Provider route compatibility enforcement (`422 UNSUPPORTED_ROUTE` for closed-loop `prv_test -> prv_wallet_b`) and multilingual **UniPay Voice** structured NLU intents across English, Amharic (`ስንት ነው?`), and Afaan Oromo (`Baankii A fayyadami`, `mirkaneessi`) with PIN blocking (`SECURITY_BLOCK`), amount mismatch disambiguation, and non-authorizing voice confirmation guardrails

---

## 7. UniPay Voice — Speech & AI Architecture, Cost & Honest Limitations

- **Supported Languages (`EN` / `አማርኛ` / `Afaan Oromoo`)**: Full localized UI, payment prompts, readback scripts, receipts, and error messages across English, Amharic (`Noto Sans Ethiopic`), and Afaan Oromo (`Qubee`), switchable mid-checkout without losing active payment state.
- **Modular Speech Service (`client/src/voice/speechAdapters.ts` + `server/src/services/addisAi.ts` + `server/src/services/voice.ts`)**:
  - **Speech Recognition**: Uses server-side **Addis AI Scribe (`turbo` streaming)** (`POST /api/voice/stt` via `AudioRecorderAdapter`) for **Amharic (`am`)** and **Afaan Oromo (`om`)** when `ADDIS_AI_API_KEY` is configured on the server, and `WebSpeechRecognitionAdapter` for **English (`en`)**. Mic permission is requested lazily; when denied or unavailable, large quick-command chips + text input remain usable.
  - **Text-to-Speech**: Uses server-side **Addis Voices** (`am-hamen` for Amharic and `om-leensaa` for Afaan Oromo via `POST /api/voice/tts` with server-side clip caching) and `BrowserSpeechSynthesisAdapter` for English, supporting Play, Pause/Resume, Repeat, Stop, and `0.85x` Slow / `1.0x` Normal speed. If audio playback or Addis AI is unavailable, UniPay falls back cleanly to live visual captions (`ttsNoNativeVoice`).
  - **Structured AI Intent Layer**: Deterministic safety and matching rules run first, with **Addis AI (`Addis-፩-አሌፍ`)** strictly schema-validated fallback for natural Amharic/Oromo conversational phrasing. Prompts exclude credentials, PINs/OTPs (`SECURITY_BLOCK`), and private user balances, never mutate state, flag amount mismatches instead of guessing, and always require explicit customer confirmation on **Approve & Pay**.
  - **Cost & Privacy**: Server-only `ADDIS_AI_API_KEY` keeps credentials out of browser bundles. Addis AI calls incur metered API usage when active, mitigated by in-memory TTS caching and `client_request_id` deduplication; English speech remains local (`\$0`) in-browser.

### 9-Step Voice Checkout Walkthrough (Afaan Oromo / Multilingual)
1. Sign in as **Demo Merchant** → create a `150 ETB` request selecting `Simulated Wallet B` as receiving provider.
2. Open the QR / payment link as **Demo Customer** → UniPay Voice loads at checkout (`/pay/:id`).
3. Switch language to **Afaan Oromoo (`OM`)** via header or Voice card without losing request state.
4. Click **Odeeffannoo Dubbisi** (`Read Payment Details`) or speak/type `"Meeqa?"` (`"How much?"`) to hear merchant, amount, receiving rail, and status.
5. Select **Simulated Bank A** (compatible) or test **Sandbox Wallet** (blocked with clear `"Karaa hin deeggaramne"` explanation + supported alternatives).
6. Review quote (`150.00 ETB` + `2.00 ETB` fee = `152.00 ETB`).
7. Listen to the confirmation prompt; explicitly tap **Mirkaneessi fi Kaffali** (`Approve & Pay`) — voice alone never debits funds.
8. Backend verifies state, idempotency, and simulated settlement.
9. UniPay Voice announces the verified result and links to the spoken/printable digital receipt.

---

## 8. Known Limitations & Future Integration Requirements

- All provider adapters (`DemoBankAAdapter`, `DemoWalletBAdapter`, `SimulatedProviderAdapter`) are local simulations; no real money or bank credentials are handled.
- Real CBE, Telebirr, EthSwitch/EIPS, Chapa, or Rafiki/ILP connectivity requires formal partnerships, sandbox/production API credentials, provider-hosted GNAP/IdP consent, and National Bank of Ethiopia regulatory compliance.
- Production deployments should replace local JSON/`/tmp` storage with a persistent relational database (PostgreSQL) and production session management.
