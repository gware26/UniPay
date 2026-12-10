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
```

---

## 3. Open Payments, ILP, and Rafiki Distinction

| Layer | Role | Status in This Prototype |
| --- | --- | --- |
| **Open Payments** | Standardized payment communication (Payment Pointers, Incoming Payments, Quotes, Outgoing Payments) | Modeled as typed resources and service steps |
| **Interledger Protocol (ILP)** | Value transfer protocol between connected payment networks | Architectural reference only (no live ILP routing) |
| **Rafiki** | Open-source software implementing Open Payments and ILP | Optional future foundation; not required locally |
| **EthSwitch / EIPS** | Existing Ethiopian national instant payment infrastructure | External system to complement via future approved integration |
| **UniPay** | Application, coordination engine, reconciliation UI, and adapter layer | Implemented locally with `DemoBankAAdapter` & `DemoWalletBAdapter` |

---

## 4. Data Schema (JSON Store & Relational SQL Blueprint)

Currently persisted in `server/data/store.json` locally (and `/tmp/unipay-demo/store.json` in Vercel Serverless) behind `JsonStore` so it deploys reliably with zero native build dependencies. Relational schema for PostgreSQL / SQLite migration:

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
| `POST` | `/api/auth/login` | Passwordless prototype login (`{ role, id }`) returning session token |
| `POST` | `/api/auth/logout` | Records logout audit event |
| `GET` / `POST` | `/api/customers` | List or register a demo customer profile |
| `GET` / `POST` | `/api/merchants` | List or register a merchant profile |
| `GET` | `/api/merchants/:id/summary` | Daily, monthly, and per-provider channel summary |
| `GET` | `/api/merchants/:id/transactions` | Filterable by `providerId`, `status`, `q`, `minAmount`, `dateFrom` |
| `POST` | `/api/transactions/:id/reconcile` | Persist transaction reconciliation flag (`{ reconciled }`) |
| `POST` | `/api/payment-requests` | Create merchant payment request + simulated incoming payment |
| `GET` | `/api/payment-requests/:id` | Hydrated request details |
| `POST` | `/api/payment-requests/:id/resolve` | Resolve Payment Pointer for a customer |
| `POST` | `/api/payment-requests/:id/quote` | Retrieve quote from selected provider adapter |
| `POST` | `/api/payments/:id/authorize` | Explicit customer consent (`autoProcess: false` stops at `AUTHORIZED`) |
| `POST` | `/api/payments/:id/process` | Execute authorized payment through `ProviderRegistry` |
| `GET` | `/api/payments/:id/status` | Poll backend payment status |
| `GET` | `/api/receipts/:id` | Digital receipt payload for customer & merchant |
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

`scripts/api-check.mjs` verifies all 6 demonstration scenarios:
1. `150 ETB` payment via **Demo Bank A** (`DemoBankAAdapter`)
2. Second payment via **Demo Wallet B** (`DemoWalletBAdapter`) with unified merchant summary
3. Simulated provider failure (`FAILED`)
4. Pre-authorization cancellation (`CANCELLED`)
5. Transaction filtering (`providerId`, `status`, `minAmount`) & persistent reconciliation
6. Duplicate payment rejection (`409 Conflict`)

---

## 7. Known Limitations & Future Integration Requirements

- All provider adapters (`DemoBankAAdapter`, `DemoWalletBAdapter`, `SimulatedProviderAdapter`) are local simulations; no real money or bank credentials are handled.
- Real CBE, Telebirr, EthSwitch/EIPS, Chapa, or Rafiki/ILP connectivity requires formal partnerships, sandbox/production API credentials, provider-hosted GNAP/IdP consent, and National Bank of Ethiopia regulatory compliance.
- Production deployments should replace local JSON/`/tmp` storage with a persistent relational database (PostgreSQL) and production session management.
