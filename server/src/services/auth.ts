import crypto from "node:crypto";
import type { JsonStore } from "../store.js";
import { id } from "../ids.js";
import { HttpError, type PaymentServices } from "./payments.js";
import type { PublicUserAccount, UserAccount, UserRole } from "../types.js";

const TOKEN_SECRET =
  process.env.AUTH_SESSION_SECRET ||
  crypto.createHash("sha256").update("unipay-ethiopia-sandbox-session-key-v1").digest("hex");

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * Validates and normalizes Ethiopian mobile phone numbers to E.164 (`+2519XXXXXXXX` or `+2517XXXXXXXX`).
 */
export function normalizeEthiopianPhone(raw?: string): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const compact = raw.replace(/[\s\-().]/g, "");
  let national = "";
  if (/^\+251[79]\d{8}$/.test(compact)) {
    national = compact.slice(4);
  } else if (/^251[79]\d{8}$/.test(compact)) {
    national = compact.slice(3);
  } else if (/^0[79]\d{8}$/.test(compact)) {
    national = compact.slice(1);
  } else if (/^[79]\d{8}$/.test(compact)) {
    national = compact;
  } else {
    throw new HttpError(400, "Enter a valid Ethiopian mobile number (+251 9XXXXXXXX or 09XXXXXXXX).");
  }
  return `+251${national}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export interface TokenPayload {
  uid: string;
  role: UserRole;
  profileId: string;
  exp: number;
}

export function signSessionToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", TOKEN_SECRET).update(body).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicUser(user: UserAccount): PublicUserAccount {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    profileId: user.profileId,
    verificationStatus: user.verificationStatus,
    isDemo: user.isDemo,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(
    private store: JsonStore,
    private payments: PaymentServices,
  ) {}

  private issueAuthResponse(user: UserAccount, rememberMe = false) {
    const ttlMs = rememberMe ? 14 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const token = signSessionToken({
      uid: user.id,
      role: user.role,
      profileId: user.profileId,
      exp: Date.now() + ttlMs,
    });
    return {
      ok: true,
      token,
      user: toPublicUser(user),
      role: user.role,
      account:
        user.role === "customer"
          ? this.payments.customer(user.profileId)
          : this.payments.merchant(user.profileId),
      simulated: true,
    };
  }

  loginWithEmail(input: { email: string; password: string; rememberMe?: boolean }) {
    const email = input.email.trim().toLowerCase();
    const user = this.store.data.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new HttpError(401, "Invalid email address or password.");
    }
    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `${user.role === "customer" ? "Customer" : "Merchant"} signed in: ${user.fullName}.`,
    );
    this.store.persist();
    return this.issueAuthResponse(user, input.rememberMe);
  }

  loginDemo(role: UserRole) {
    const demoEmail = role === "customer" ? "customer@unipay.demo" : "merchant@unipay.demo";
    const user = this.store.data.users.find(
      (u) => u.isDemo && u.role === role && u.email === demoEmail,
    );
    if (!user) {
      throw new HttpError(404, `Demo ${role} account is unavailable`);
    }
    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `Evaluator signed in via demo account (${user.email}).`,
    );
    this.store.persist();
    return this.issueAuthResponse(user, false);
  }

  /**
   * Preserves legacy { role, id } shortcut ONLY for pre-seeded demo profiles.
   */
  loginSeededLegacy(role: UserRole, profileId: string) {
    const user = this.store.data.users.find(
      (u) => u.isDemo && u.role === role && u.profileId === profileId,
    );
    if (!user) {
      throw new HttpError(401, "Email and password required for non-demo accounts");
    }
    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `${role === "customer" ? "Customer" : "Merchant"} signed in: ${user.fullName}.`,
    );
    this.store.persist();
    return this.issueAuthResponse(user, false);
  }

  register(input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    accountType: UserRole;
    businessName?: string;
    businessCategory?: string;
    businessLocation?: string;
    settlementProviderId?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    if (!email.includes("@")) {
      throw new HttpError(400, "Enter a valid email address.");
    }
    if (this.store.data.users.some((u) => u.email.toLowerCase() === email)) {
      throw new HttpError(409, "An account with this email address already exists.");
    }

    if (input.password.length < 6) {
      throw new HttpError(400, "Password must be at least 6 characters.");
    }

    const now = new Date().toISOString();
    const normalizedPhone = normalizeEthiopianPhone(input.phone);

    if (input.accountType === "customer") {
      const profile = this.payments.createCustomer({
        name: input.fullName.trim(),
        campus: "Jimma University",
        defaultProviderId: input.settlementProviderId || "prv_bank_a",
      });
      const user: UserAccount = {
        id: id("usr"),
        fullName: input.fullName.trim(),
        email,
        phone: normalizedPhone,
        role: "customer",
        profileId: profile.id,
        passwordHash: hashPassword(input.password),
        isDemo: false,
        createdAt: now,
      };
      this.store.data.users.push(user);
      this.store.persist();
      return this.issueAuthResponse(user, true);
    }

    // Merchant registration requires business info & NEVER auto-grants verified privileges
    const businessName = (input.businessName || "").trim();
    const businessLocation = (input.businessLocation || "").trim();
    if (businessName.length < 2) {
      throw new HttpError(400, "Business name is required for merchant registration.");
    }
    if (businessLocation.length < 2) {
      throw new HttpError(400, "Business location is required for merchant registration.");
    }

    const merchantProfile = this.payments.createMerchant({
      name: businessName,
      category: input.businessCategory?.trim() || "Campus Business",
      location: businessLocation,
      destinationProviderId: input.settlementProviderId || "prv_wallet_b",
    });

    const user: UserAccount = {
      id: id("usr"),
      fullName: input.fullName.trim(),
      email,
      phone: normalizedPhone,
      role: "merchant",
      profileId: merchantProfile.id,
      passwordHash: hashPassword(input.password),
      verificationStatus: "PENDING_REVIEW",
      isDemo: false,
      createdAt: now,
    };
    this.store.data.users.push(user);
    this.payments.notifications.emit(
      "auth.session",
      merchantProfile.id,
      `Merchant registered (${businessName}) with verification status: PENDING_REVIEW.`,
    );
    this.store.persist();
    return this.issueAuthResponse(user, true);
  }

  /**
   * Sandbox-safe password recovery: issues a short-lived one-time recovery token for registered
   * non-demo accounts without requiring live SMS/email gateways. Seeded demo accounts stay locked at Demo@123.
   */
  requestPasswordRecovery(emailRaw: string) {
    const email = emailRaw.trim().toLowerCase();
    const user = this.store.data.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      throw new HttpError(404, "Account not found for that email address.");
    }
    if (user.isDemo) {
      throw new HttpError(
        403,
        "Cannot modify seeded demo account password (use Demo@123 to sign in).",
      );
    }
    const sandboxResetToken = crypto.randomBytes(4).toString("hex").toUpperCase();
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
    user.passwordResetTokenHash = sha256Hex(sandboxResetToken);
    user.passwordResetExpiresAt = expiresAt;
    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `Sandbox password recovery token issued for ${user.email}.`,
    );
    this.store.persist();
    return {
      ok: true,
      email: user.email,
      sandboxResetToken,
      expiresAt,
      simulated: true,
    };
  }

  confirmPasswordReset(input: { email: string; token: string; newPassword: string }) {
    const email = input.email.trim().toLowerCase();
    const user = this.store.data.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      throw new HttpError(404, "Account not found for that email address.");
    }
    if (user.isDemo) {
      throw new HttpError(403, "Cannot modify seeded demo account password.");
    }
    if (input.newPassword.length < 6) {
      throw new HttpError(400, "Password must be at least 6 characters.");
    }
    if (
      !user.passwordResetTokenHash ||
      !user.passwordResetExpiresAt ||
      Date.parse(user.passwordResetExpiresAt) <= Date.now() ||
      sha256Hex(input.token.trim().toUpperCase()) !== user.passwordResetTokenHash
    ) {
      throw new HttpError(400, "Invalid or expired recovery token.");
    }
    user.passwordHash = hashPassword(input.newPassword);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `Password reset completed for ${user.email}.`,
    );
    this.store.persist();
    return { ok: true, email: user.email };
  }

  updateProfile(
    userId: string,
    input: {
      fullName?: string;
      phone?: string;
      location?: string;
      businessName?: string;
      businessCategory?: string;
      providerId?: string;
    },
  ) {
    const user = this.store.data.users.find((u) => u.id === userId);
    if (!user) throw new HttpError(404, "Account not found");

    if (input.fullName !== undefined) {
      const cleaned = input.fullName.trim();
      if (cleaned.length < 2) throw new HttpError(400, "Full name must be at least 2 characters.");
      user.fullName = cleaned;
    }

    if (input.phone !== undefined) {
      user.phone = normalizeEthiopianPhone(input.phone);
    }

    if (input.providerId !== undefined) {
      const exists = this.store.data.providers.some((p) => p.id === input.providerId);
      if (!exists) throw new HttpError(400, "Selected provider does not exist.");
    }

    if (user.role === "customer") {
      const customer = this.payments.customer(user.profileId);
      if (input.fullName !== undefined) customer.name = user.fullName;
      if (input.location !== undefined && input.location.trim()) {
        customer.campus = input.location.trim();
      }
      if (input.providerId !== undefined) customer.defaultProviderId = input.providerId;
    } else {
      const merchant = this.payments.merchant(user.profileId);
      if (input.businessName !== undefined && input.businessName.trim()) {
        if (input.businessName.trim().length < 2) {
          throw new HttpError(400, "Business name must be at least 2 characters.");
        }
        merchant.name = input.businessName.trim();
      }
      if (input.businessCategory !== undefined && input.businessCategory.trim()) {
        merchant.category = input.businessCategory.trim();
      }
      if (input.location !== undefined && input.location.trim()) {
        merchant.location = input.location.trim();
      }
      if (input.providerId !== undefined) {
        merchant.destinationProviderId = input.providerId;
      }
    }

    this.payments.notifications.emit(
      "auth.session",
      user.profileId,
      `Profile updated for ${user.fullName}.`,
    );
    this.store.persist();
    return {
      ok: true,
      user: toPublicUser(user),
      account:
        user.role === "customer"
          ? this.payments.customer(user.profileId)
          : this.payments.merchant(user.profileId),
    };
  }

  fromToken(token?: string): PublicUserAccount | null {
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const user = this.store.data.users.find((u) => u.id === payload.uid);
    return user ? toPublicUser(user) : null;
  }
}
