# UniPay Ethiopia

**A Unified, Open Payments-Powered Payment Experience and Integration Platform**

One connected experience for customers, merchants, and financial service providers — starting with **UniPay Campus** at Jimma University.

**Mode:** All money movement in this repository is **SIMULATED**. No real funds, CBE, Telebirr, EthSwitch, Rafiki, or Interledger packets are used.

## Vision & Ecosystem Positioning

UniPay aims to make digital payments across participating Ethiopian financial service providers easier to access, integrate, and manage across three coordinated sides:

- **Customers:** Choose a supported payment source, review details and fees, authorize payment, and keep receipts.
- **Merchants:** Create payment requests (QR/links), receive confirmed payment notifications, view reports, and reconcile channels in one place.
- **Financial Service Providers & Developers:** Connect through common integration interfaces (`PaymentProvider`), provider adapters, and Open Payments standards where supported.

### Coexistence with EthSwitch / Ethiopay

EthSwitch already operates national payment infrastructure in Ethiopia (including instant payments, interoperable QR, Request-to-Pay, and an announced interoperable merchant portal), alongside payment aggregators such as Chapa and Santim Pay.

**UniPay does not claim to replace EthSwitch or be the first to connect Ethiopian providers.** Instead, UniPay investigates a specific product and developer layer on top of existing infrastructure: even where payment rails are interoperable, can customers, small campus merchants, and developers benefit from a consistent customer payment experience, Open Payments-compatible adapters, unified multi-channel reconciliation, and assisted-access inclusion?

## What UniPay Does Not Promise (v1)

- Connecting every Ethiopian bank and mobile wallet out of the box
- Real CBE-to-Telebirr transfers without an approved integration
- Zero transaction fees or guaranteed instant settlement
- Replacing EthSwitch, Ethiopay, or existing national infrastructure

## Main features

- **UniPay Campus MVP:** Create 150 ETB requests, QR codes, and payment links; pay using Simulated Bank A (CBE example) or Simulated Wallet B (Telebirr example) into the same unified merchant dashboard
- **Unified Merchant Reconciliation:** Live request status, multi-channel settlement breakdown, per-transaction reconciliation marking, and CSV report export
- **Customer & QR Experience:** Camera/image/manual QR resolution, Safe-Pay Shield quote & consent review (never collects bank PINs or OTPs), processing spinner, printable receipts, and filtered history
- **Assisted-Access Prototype (`/assisted`):** Trusted campus shop/pharmacy read-aloud verification in English, Amharic, and Afaan Oromo with zero PIN sharing
- **Passwordless Account Switching (`/auth`):** Sign in, log out, or create temporary student/merchant profiles
- **Provider Sandbox (`/simulator`):** Configurable illustrative fees, settlement delay, provider decline toggle, simulated Open Payments event log, and data reset

## Technology Roles

| Technology / Layer | Role in UniPay |
| --- | --- |
| **Open Payments** | Standardized payment communication, Payment Pointers, Incoming Payments, Quotes, and Outgoing Payments where supported |
| **Interledger (ILP)** | Value transfer between connected payment networks where supported |
| **Rafiki** | Potential open-source foundation for compatible Open Payments / ILP services |
| **EthSwitch / EIPS** | Existing Ethiopian national payment infrastructure that UniPay could complement through approved integrations |
| **UniPay Coordination Engine** | The customer UX, merchant reconciliation, and `PaymentProvider` adapter layer built in this project |

## Technology stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, Lucide icons, `qrcode.react`, `html5-qrcode` |
| Backend | Node.js, Express, TypeScript, Zod validation |
| Data | JSON file store (`server/data/store.json` locally; `/tmp/unipay-demo` on Vercel Serverless) |
| Payments | Modular `PaymentProvider` interface + `SimulatedProviderAdapter` |

## System architecture

```mermaid
flowchart LR
  CustomerUI[Customer & Assisted UI] --> API[Express Coordination API]
  MerchantUI[Merchant & Reconciliation UI] --> API
  SandboxUI[Provider Sandbox UI] --> API
  API --> Services[Modular Payment Services]
  Services --> SM[Payment State Machine]
  SM --> Store[JSON Store]
  Services --> Adapter[PaymentProvider / SimulatedProviderAdapter]
  Adapter -->|"future approved integration"| Future[Open Payments / Rafiki / ILP / EthSwitch]
```

## Installation & Run

Requires Node.js 20+.

```bash
cd "c:\Users\gware\Documents\Hacktons\the demo"
copy .env.example .env
npm run install:all
npm run dev
```

- Frontend: `http://localhost:5173`
- API Health: `http://localhost:4000/api/health`
- API Verification: `node scripts/api-check.mjs`
- Production Build: `npm run build`
