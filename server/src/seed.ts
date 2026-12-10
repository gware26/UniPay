import { etbToAmount } from "./ids.js";
import type { StoreData } from "./types.js";

export const SEEDED_IDS = {
  cafeteria: "mch_ju_cafeteria",
  bookstore: "mch_ju_bookstore",
  kiosk: "mch_ju_kiosk",
  customer: "cst_abebe",
  cbe: "prv_cbe",
  telebirr: "prv_telebirr",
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
        id: SEEDED_IDS.cbe,
        name: "Commercial Bank of Ethiopia",
        shortName: "CBE (Bank A)",
        kind: "bank",
        simulated: true,
        description: "Simulated Bank A rail (illustrative CBE example). Not a live integration.",
      },
      {
        id: SEEDED_IDS.telebirr,
        name: "Telebirr",
        shortName: "Telebirr (Wallet B)",
        kind: "mobile_money",
        simulated: true,
        description: "Simulated Wallet B rail (illustrative Telebirr example). Not a live integration.",
      },
      {
        id: SEEDED_IDS.testWallet,
        name: "UniPay Test Wallet",
        shortName: "Test wallet",
        kind: "test_wallet",
        simulated: true,
        description: "Local sandbox wallet used only inside this prototype.",
      },
    ],
    merchants: [
      {
        id: SEEDED_IDS.cafeteria,
        name: "Jimma University Cafeteria",
        location: "Main campus, Jimma University",
        paymentPointer: "$unipay.demo/ju-cafeteria",
        destinationProviderId: SEEDED_IDS.telebirr,
      },
      {
        id: SEEDED_IDS.bookstore,
        name: "Campus Bookstore",
        location: "Student union, Jimma University",
        paymentPointer: "$unipay.demo/ju-bookstore",
        destinationProviderId: SEEDED_IDS.testWallet,
      },
      {
        id: SEEDED_IDS.kiosk,
        name: "Campus Mini Mart",
        location: "1 km market edge, near campus gate",
        paymentPointer: "$unipay.demo/ju-kiosk",
        destinationProviderId: SEEDED_IDS.cbe,
      },
    ],
    customers: [
      {
        id: SEEDED_IDS.customer,
        name: "Abebe Kebede",
        campus: "Jimma University",
        paymentPointer: "$unipay.demo/abebe",
        defaultProviderId: SEEDED_IDS.cbe,
      },
    ],
    paymentRequests: [
      {
        id: SEEDED_IDS.sampleRequest,
        merchantId: SEEDED_IDS.cafeteria,
        amountEtb: 150,
        currency: "ETB",
        description: "Lunch — Cafeteria Meal (Sample)",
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
