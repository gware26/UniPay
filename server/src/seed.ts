import crypto from "node:crypto";
import { etbToAmount } from "./ids.js";
import type { StoreData, UserAccount } from "./types.js";

function seedPasswordHash(password: string, saltHex: string): string {
  const derived = crypto.scryptSync(password, saltHex, 64).toString("hex");
  return `${saltHex}:${derived}`;
}

export function createSeedUsers(): UserAccount[] {
  const now = new Date().toISOString();
  return [
    {
      id: "usr_demo_customer",
      fullName: "Abebe Kebede",
      email: "customer@unipay.demo",
      phone: "+251911000101",
      role: "customer",
      profileId: "cst_abebe",
      passwordHash: seedPasswordHash("Demo@123", "unipay_demo_salt_customer"),
      isDemo: true,
      createdAt: now,
    },
    {
      id: "usr_demo_merchant",
      fullName: "Jimma University Cafeteria",
      email: "merchant@unipay.demo",
      phone: "+251911000202",
      role: "merchant",
      profileId: "mch_ju_cafeteria",
      passwordHash: seedPasswordHash("Demo@123", "unipay_demo_salt_merchant"),
      verificationStatus: "VERIFIED_DEMO",
      isDemo: true,
      createdAt: now,
    },
  ];
}

export const SEEDED_IDS = {
  cafeteria: "mch_ju_cafeteria",
  bookstore: "mch_ju_bookstore",
  kiosk: "mch_ju_kiosk",
  pharmacy: "mch_ju_pharmacy",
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
    users: createSeedUsers(),
    demoConfig: {
      feeEtb,
      processDelayMs,
      defaultOutcome: "success",
    },
    providers: [
      {
        id: SEEDED_IDS.bankA,
        name: "Simulated Bank A",
        shortName: "Simulated Bank A",
        kind: "bank",
        adapterName: "DemoBankAAdapter",
        status: "simulated_ready",
        simulated: true,
        description: "Simulated participating bank rail in the UniPay sandbox. Not a live bank.",
      },
      {
        id: SEEDED_IDS.walletB,
        name: "Simulated Wallet B",
        shortName: "Simulated Wallet B",
        kind: "mobile_money",
        adapterName: "DemoWalletBAdapter",
        status: "simulated_ready",
        simulated: true,
        description:
          "Simulated participating mobile wallet rail in the UniPay sandbox. Not a live wallet.",
      },
      {
        id: SEEDED_IDS.testWallet,
        name: "UniPay Sandbox Wallet",
        shortName: "Sandbox Wallet",
        kind: "test_wallet",
        adapterName: "SimulatedProviderAdapter",
        status: "simulated_ready",
        simulated: true,
        description: "Local sandbox wallet used inside this simulated environment.",
      },
    ],
    merchants: [
      {
        id: SEEDED_IDS.cafeteria,
        name: "Jimma University Cafeteria",
        category: "Campus Dining",
        location: "Main campus, Jimma University",
        paymentPointer: "$unipay.sandbox/ju-cafeteria",
        destinationProviderId: SEEDED_IDS.walletB,
        simulatedBalanceEtb: 1200,
        verificationStatus: "VERIFIED_DEMO",
      },
      {
        id: SEEDED_IDS.bookstore,
        name: "Campus Bookstore",
        category: "Academic Supplies",
        location: "Student union, Jimma University",
        paymentPointer: "$unipay.sandbox/ju-bookstore",
        destinationProviderId: SEEDED_IDS.testWallet,
        simulatedBalanceEtb: 450,
        verificationStatus: "VERIFIED_DEMO",
      },
      {
        id: SEEDED_IDS.kiosk,
        name: "Campus Mini Mart",
        category: "Convenience & Retail",
        location: "Main gate, Jimma University",
        paymentPointer: "$unipay.sandbox/ju-kiosk",
        destinationProviderId: SEEDED_IDS.bankA,
        simulatedBalanceEtb: 300,
        verificationStatus: "VERIFIED_DEMO",
      },
      {
        id: SEEDED_IDS.pharmacy,
        name: "JU Student Clinic Pharmacy",
        category: "Campus Health",
        location: "Student Clinic, Jimma University",
        paymentPointer: "$unipay.sandbox/ju-clinic-pharmacy",
        destinationProviderId: SEEDED_IDS.bankA,
        simulatedBalanceEtb: 0,
        verificationStatus: "VERIFIED_DEMO",
      },
    ],
    customers: [
      {
        id: SEEDED_IDS.customer,
        name: "Abebe Kebede",
        campus: "Jimma University · Information Science",
        paymentPointer: "$unipay.sandbox/abebe",
        defaultProviderId: SEEDED_IDS.bankA,
        simulatedBalanceEtb: 1250,
      },
      {
        id: SEEDED_IDS.customerTwo,
        name: "Hanna Tadesse",
        campus: "Jimma University · Medicine",
        paymentPointer: "$unipay.sandbox/hanna",
        defaultProviderId: SEEDED_IDS.walletB,
        simulatedBalanceEtb: 980,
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
          walletAddress: "$unipay.sandbox/ju-cafeteria",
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
