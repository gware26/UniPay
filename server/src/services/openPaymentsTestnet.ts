import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  createAuthenticatedClient,
  createUnauthenticatedClient,
  isFinalizedGrantWithAccessToken,
  isPendingGrant,
  type AuthenticatedClient,
} from "@interledger/open-payments";
import { HttpError, type NotificationService } from "./payments.js";

export interface OpenPaymentsConfigStatus {
  configured: boolean;
  clientWalletAddress: string | null;
  defaultSenderWallet: string | null;
  defaultReceiverWallet: string | null;
  testWalletHome: string;
  docsUrl: string;
}

interface PendingGrantPayload {
  continueUri: string;
  continueToken: string;
  quoteId: string;
  senderResourceServer: string;
  senderWalletId: string;
  incomingPaymentUrl: string;
  receiveAmount: { value: string; assetCode: string; assetScale: number };
  debitAmount: { value: string; assetCode: string; assetScale: number };
  description: string;
  exp: number;
}

export function normalizeWalletAddressUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new HttpError(400, "Wallet address URL is required");
  const urlString = trimmed.startsWith("$") ? `https://${trimmed.slice(1)}` : trimmed;
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new HttpError(400, "Invalid wallet address URL format");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new HttpError(400, "Wallet address URL must use https:// or $pointer notation");
  }
  return parsed.toString().replace(/\/$/, "");
}

function readPrivateKeyMaterial(): string | null {
  const b64 = process.env.OP_PRIVATE_KEY_BASE64?.trim();
  if (b64) {
    return Buffer.from(b64, "base64").toString("utf8");
  }
  const raw = process.env.OP_PRIVATE_KEY?.trim();
  if (!raw) return null;
  if (raw.includes("BEGIN") && raw.includes("PRIVATE KEY")) {
    return raw.replace(/\\n/g, "\n");
  }
  const resolved = path.resolve(process.cwd(), raw);
  if (fs.existsSync(resolved)) {
    return fs.readFileSync(resolved, "utf8");
  }
  return raw.replace(/\\n/g, "\n");
}

function scaleAmountToInteger(humanAmount: number, assetScale: number): string {
  if (!Number.isFinite(humanAmount) || humanAmount <= 0) {
    throw new HttpError(400, "Amount must be greater than zero");
  }
  const factor = 10 ** assetScale;
  return String(Math.round(humanAmount * factor));
}

export class OpenPaymentsTestnetService {
  constructor(private notifications: NotificationService) {}

  status(): OpenPaymentsConfigStatus {
    const wallet = process.env.OP_WALLET_ADDRESS?.trim() || null;
    const keyId = process.env.OP_KEY_ID?.trim() || null;
    const privateKey = readPrivateKeyMaterial();

    return {
      configured: Boolean(wallet && keyId && privateKey),
      clientWalletAddress: wallet,
      defaultSenderWallet: process.env.OP_DEFAULT_SENDER_WALLET?.trim() || null,
      defaultReceiverWallet: process.env.OP_DEFAULT_RECEIVER_WALLET?.trim() || null,
      testWalletHome: "https://wallet.interledger-test.dev",
      docsUrl: "https://openpayments.dev/overview/getting-started/",
    };
  }

  private getCredentials(): {
    walletAddressUrl: string;
    keyId: string;
    privateKeyPem: string;
    privateKeyObject: crypto.KeyObject;
  } {
    const wallet = process.env.OP_WALLET_ADDRESS?.trim();
    const keyId = process.env.OP_KEY_ID?.trim();
    const privateKeyPem = readPrivateKeyMaterial();
    if (!wallet || !keyId || !privateKeyPem) {
      throw new HttpError(
        503,
        "Interledger Testnet credentials (OP_WALLET_ADDRESS, OP_KEY_ID, OP_PRIVATE_KEY) are not configured on this server.",
      );
    }
    try {
      const privateKeyObject = crypto.createPrivateKey(privateKeyPem);
      return {
        walletAddressUrl: normalizeWalletAddressUrl(wallet),
        keyId,
        privateKeyPem,
        privateKeyObject,
      };
    } catch {
      throw new HttpError(500, "Invalid OP_PRIVATE_KEY format; expected Ed25519 PEM private key");
    }
  }

  private sealingKey(keyId: string, privateKeyPem: string): Buffer {
    return crypto.createHash("sha256").update(`${keyId}:${privateKeyPem}`).digest();
  }

  private sealSession(payload: PendingGrantPayload, keyId: string, privateKeyPem: string): string {
    const key = this.sealingKey(keyId, privateKeyPem);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, encrypted]).toString("base64url");
  }

  private unsealSession(token: string, keyId: string, privateKeyPem: string): PendingGrantPayload {
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const ciphertext = raw.subarray(28);
      const key = this.sealingKey(keyId, privateKeyPem);
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
      const parsed = JSON.parse(plaintext) as PendingGrantPayload;
      if (!parsed.exp || parsed.exp < Date.now()) {
        throw new Error("expired");
      }
      return parsed;
    } catch {
      throw new HttpError(400, "Open Payments session token is invalid or expired");
    }
  }

  private async authenticatedClient(): Promise<{
    client: AuthenticatedClient;
    creds: ReturnType<OpenPaymentsTestnetService["getCredentials"]>;
  }> {
    const creds = this.getCredentials();
    const client = await createAuthenticatedClient({
      walletAddressUrl: creds.walletAddressUrl,
      keyId: creds.keyId,
      privateKey: creds.privateKeyObject,
      requestTimeoutMs: 12000,
    });
    return { client, creds };
  }

  /**
   * Read-only public discovery against any Open Payments Wallet Address server
   * (no private keys required).
   */
  async inspectWallet(rawUrl: string) {
    const url = normalizeWalletAddressUrl(rawUrl);
    const client = await createUnauthenticatedClient({ requestTimeoutMs: 10000 });
    try {
      const wallet = await client.walletAddress.get({ url });
      const jwks = await client.walletAddress.getKeys({ url }).catch(() => ({ keys: [] }));
      return {
        id: wallet.id,
        publicName: wallet.publicName ?? null,
        assetCode: wallet.assetCode,
        assetScale: wallet.assetScale,
        authServer: wallet.authServer,
        resourceServer: wallet.resourceServer,
        keysCount: Array.isArray(jwks.keys) ? jwks.keys.length : 0,
        liveDiscovery: true,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach Wallet Address server";
      throw new HttpError(502, `Wallet discovery failed: ${msg}`);
    }
  }

  async startTestnetPayment(input: {
    senderWalletAddress: string;
    receiverWalletAddress: string;
    amount: number;
    description: string;
    returnUrl: string;
  }) {
    const senderUrl = normalizeWalletAddressUrl(input.senderWalletAddress);
    const receiverUrl = normalizeWalletAddressUrl(input.receiverWalletAddress);
    const { client, creds } = await this.authenticatedClient();

    try {
      const [senderWallet, receiverWallet] = await Promise.all([
        client.walletAddress.get({ url: senderUrl }),
        client.walletAddress.get({ url: receiverUrl }),
      ]);

      // 1. Non-interactive grant + Incoming Payment on receiver resource server
      const incomingGrant = await client.grant.request(
        { url: receiverWallet.authServer },
        {
          access_token: {
            access: [{ type: "incoming-payment", actions: ["create", "read"] }],
          },
        },
      );
      if (!isFinalizedGrantWithAccessToken(incomingGrant)) {
        throw new HttpError(502, "Receiver authorization server did not finalize incoming-payment grant");
      }

      const incomingValue = scaleAmountToInteger(input.amount, receiverWallet.assetScale);
      const incomingPayment = await client.incomingPayment.create(
        {
          url: receiverWallet.resourceServer,
          accessToken: incomingGrant.access_token.value,
        },
        {
          walletAddress: receiverWallet.id,
          incomingAmount: {
            value: incomingValue,
            assetCode: receiverWallet.assetCode,
            assetScale: receiverWallet.assetScale,
          },
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          metadata: {
            description: input.description.trim() || "UniPay Campus Checkout",
            platform: "UniPay Ethiopia",
          },
        },
      );

      // 2. Non-interactive grant + Quote on sender resource server
      const quoteGrant = await client.grant.request(
        { url: senderWallet.authServer },
        {
          access_token: {
            access: [{ type: "quote", actions: ["create", "read"] }],
          },
        },
      );
      if (!isFinalizedGrantWithAccessToken(quoteGrant)) {
        throw new HttpError(502, "Sender authorization server did not finalize quote grant");
      }

      const quote = await client.quote.create(
        {
          url: senderWallet.resourceServer,
          accessToken: quoteGrant.access_token.value,
        },
        {
          walletAddress: senderWallet.id,
          receiver: incomingPayment.id,
          method: "ilp",
        },
      );

      // 3. Interactive GNAP grant for Outgoing Payment
      const nonce = crypto.randomUUID();
      const outgoingGrant = await client.grant.request(
        { url: senderWallet.authServer },
        {
          access_token: {
            access: [
              {
                type: "outgoing-payment",
                actions: ["create", "read"],
                identifier: senderWallet.id,
                limits: {
                  debitAmount: quote.debitAmount,
                },
              },
            ],
          },
          interact: {
            start: ["redirect"],
            finish: {
              method: "redirect",
              uri: input.returnUrl,
              nonce,
            },
          },
        },
      );

      if (!isPendingGrant(outgoingGrant)) {
        throw new HttpError(502, "Sender authorization server did not return interactive GNAP redirect");
      }

      const sessionToken = this.sealSession(
        {
          continueUri: outgoingGrant.continue.uri,
          continueToken: outgoingGrant.continue.access_token.value,
          quoteId: quote.id,
          senderResourceServer: senderWallet.resourceServer,
          senderWalletId: senderWallet.id,
          incomingPaymentUrl: incomingPayment.id,
          receiveAmount: quote.receiveAmount,
          debitAmount: quote.debitAmount,
          description: input.description.trim() || "UniPay Campus Checkout",
          exp: Date.now() + 15 * 60 * 1000,
        },
        creds.keyId,
        creds.privateKeyPem,
      );

      this.notifications.emit(
        "quote.created",
        incomingPayment.id.split("/").pop() ?? "op_testnet",
        `Open Payments testnet quote ${quote.id} prepared (${senderWallet.id} -> ${receiverWallet.id}); awaiting GNAP IdP consent.`,
      );

      return {
        status: "INTERACTION_REQUIRED" as const,
        redirectUrl: outgoingGrant.interact.redirect,
        sessionToken,
        incomingPayment: {
          id: incomingPayment.id,
          incomingAmount: incomingPayment.incomingAmount,
        },
        quote: {
          id: quote.id,
          receiveAmount: quote.receiveAmount,
          debitAmount: quote.debitAmount,
        },
        senderWallet: {
          id: senderWallet.id,
          assetCode: senderWallet.assetCode,
          assetScale: senderWallet.assetScale,
        },
        receiverWallet: {
          id: receiverWallet.id,
          assetCode: receiverWallet.assetCode,
          assetScale: receiverWallet.assetScale,
        },
      };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const msg = err instanceof Error ? err.message : "Open Payments testnet flow failed";
      throw new HttpError(502, `Open Payments error: ${msg}`);
    }
  }

  async completeTestnetPayment(input: { sessionToken: string; interactRef: string }) {
    const { client, creds } = await this.authenticatedClient();
    const session = this.unsealSession(input.sessionToken, creds.keyId, creds.privateKeyPem);

    try {
      const finalizedGrant = await client.grant.continue(
        {
          url: session.continueUri,
          accessToken: session.continueToken,
        },
        {
          interact_ref: input.interactRef.trim(),
        },
      );

      if (!isFinalizedGrantWithAccessToken(finalizedGrant)) {
        throw new HttpError(409, "Authorization grant was not finalized with an access token");
      }

      const outgoingPayment = await client.outgoingPayment.create(
        {
          url: session.senderResourceServer,
          accessToken: finalizedGrant.access_token.value,
        },
        {
          walletAddress: session.senderWalletId,
          quoteId: session.quoteId,
          metadata: {
            description: session.description,
            platform: "UniPay Ethiopia",
          },
        },
      );

      this.notifications.emit(
        "outgoing_payment.completed",
        outgoingPayment.id.split("/").pop() ?? "op_testnet",
        `Open Payments testnet settlement submitted: ${outgoingPayment.id} (${session.debitAmount.value} ${session.debitAmount.assetCode}).`,
      );

      return {
        status: "SUCCEEDED" as const,
        outgoingPayment: {
          id: outgoingPayment.id,
          walletAddress: outgoingPayment.walletAddress,
          receiver: outgoingPayment.receiver,
          debitAmount: outgoingPayment.debitAmount,
          receiveAmount: outgoingPayment.receiveAmount,
          sentAmount: outgoingPayment.sentAmount,
          failed: outgoingPayment.failed,
          createdAt: outgoingPayment.createdAt,
        },
        incomingPaymentUrl: session.incomingPaymentUrl,
        testnetLive: true,
      };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const msg = err instanceof Error ? err.message : "Failed to complete Open Payments grant";
      throw new HttpError(502, `Open Payments continuation failed: ${msg}`);
    }
  }
}
