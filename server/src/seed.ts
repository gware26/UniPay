import { etbToAmount } from "./ids.js";
import type { StoreData } from "./types.js";

export const SEEDED_IDS = {
  cafeteria: "mch_ju_cafeteria",
  bookstore: "mch_ju_bookstore",
  kiosk: "mch_ju_kiosk",
  customer: "cst_abebe",
  customerTwo: "cst_hanna",
  bankA: "prv_bank_a",
  walletB: "prv_wallet_b",
  testWallet: "prv_test",
  sampleRequest: "pr_sample_lunch150",
};

export function createSeed(
  feeEtb: number,
  processDelayMs: number,
  publicAppUrl = "http://localhost:5173",
): StoreData {
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const baseUrl = publicAppUrl.replace(/\/$/, "");

  return {
    demoConfig: {
      feeEtb,
      processDelayMs,
      defaultOutcome: "success",
    },
    providers: [
      {
        id: SEEDED_IDS.bankA,
        name: "Demo Bank A",
        shortName: "Demo Bank A",
        kind: "bank",
        adapterName: "DemoBankAAdapter",
        status: "simulated_ready",
        simulated: true,
        description: "Simulated bank payment adapter for the campus prototype. Not a live bank.",
      },
      {
        id: SEEDED_IDS.walletB,
        name: "Demo Wallet B",
        shortName: "Demo Wallet B",
        kind: "mobile_money",
        adapterName: "DemoWalletBAdapter",
        status: "simulated_ready",
        simulated: true,
        description:
          "Simulated mobile wallet payment adapter for the campus prototype. Not a live wallet.",
      },
      {
        id: SEEDED_IDS.testWallet,
        name: "UniPay Sandbox Wallet",
        shortName: "Sandbox Wallet",
        kind: "test_wallet",
        adapterName: "SimulatedProviderAdapter",
        status: "simulated_ready",
        simulated: true,
        description: "Local sandbox test wallet used only inside this prototype.",
      },
    ],
    merchants: [
      {
        id: SEEDED_IDS.cafeteria,
        name: "Jimma University Cafeteria",
        category: "Campus Dining",
        location: "Main campus, Jimma University",
        paymentPointer: "$unipay.demo/ju-cafeteria",
        destinationProviderId: SEEDED_IDS.walletB,
      },
      {
        id: SEEDED_IDS.bookstore,
        name: "Campus Bookstore",
        category: "Academic Supplies",
        location: "Student union, Jimma University",
        paymentPointer: "$unipay.demo/ju-bookstore",
        destinationProviderId: SEEDED_IDS.testWallet,
      },
      {
        id: SEEDED_IDS.kiosk,
        name: "Campus Mini Mart",
        category: "Convenience & Retail",
        location: "Main gate, Jimma University",
        paymentPointer: "$unipay.demo/ju-kiosk",
        destinationProviderId: SEEDED_IDS.bankA,
      },
    ],
    customers: [
      {
        id: SEEDED_IDS.customer,
        name: "Abebe Kebede",
        campus: "Jimma University · Information Science",
        paymentPointer: "$unipay.demo/abebe",
        defaultProviderId: SEEDED_IDS.bankA,
      },
      {
        id: SEEDED_IDS.customerTwo,
        name: "Hanna Tadesse",
        campus: "Jimma University · Medicine",
        paymentPointer: "$unipay.demo/hanna",
        defaultProviderId: SEEDED_IDS.walletB,
      },
    ],
    paymentRequests: [
      {
        id: SEEDED_IDS.sampleRequest,
        merchantId: SEEDED_IDS.cafeteria,
        amountEtb: 150,
        currency: "ETB",
        description: "Lunch — Cafeteria Meal",
        merchantReference: "JU-LUNCH-150",
        status: "CREATED",
        incomingPayment: {
          id: "ip_sample_lunch150",
          walletAddress: "$unipay.demo/ju-cafeteria",
          incomingAmount: etbToAmount(150),
          expiresAt: expires.toISOString(),
          simulated: true,
        },
        quote: null,
        outgoingPayment: null,
        customerId: null,
        sourceProviderId: null,
        failReason: null,
        demoOutcome: "success",
        paymentLink: `${baseUrl}/pay/${SEEDED_IDS.sampleRequest}`,
        settlementReference: null,
        providerTrace: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        authorizedAt: null,
        processedAt: null,
      },
    ],
    transactions: [],
    events: [
      {
        id: "evt_sample_seed",
        type: "incoming_payment.created",
        paymentRequestId: SEEDED_IDS.sampleRequest,
        summary: "Seeded sample 150.00 ETB request for Jimma University Cafeteria.",
        simulated: true,
        createdAt: now.toISOString(),
      },
    ],
  };
}
