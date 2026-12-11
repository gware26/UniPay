import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { get, put } from "@vercel/blob";
import type { StoreData } from "./types.js";
import { createSeed, createSeedUsers } from "./seed.js";

const DATA_DIR = process.env.VERCEL
  ? join(tmpdir(), "unipay-demo")
  : join(__dirname, "..", "data");
const DATA_FILE = join(DATA_DIR, "store.json");
const BLOB_PATHNAME = "unipay/store.json";

async function streamToUtf8(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export class JsonStore {
  data: StoreData;
  private dirty = false;
  private syncPromise: Promise<void> | null = null;
  private readonly useBlob = Boolean(
    process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID),
  );

  constructor(
    private feeEtb: number,
    private processDelayMs: number,
    private publicAppUrl = "http://localhost:5173",
  ) {
    try {
      mkdirSync(DATA_DIR, { recursive: true });
    } catch {
      // Fallback to in-memory only if filesystem is read-only
    }
    this.data = this.loadLocal();
  }

  private normalize(parsed: StoreData): StoreData {
    if (!parsed.demoConfig) {
      parsed.demoConfig = {
        feeEtb: this.feeEtb,
        processDelayMs: this.processDelayMs,
        defaultOutcome: "success",
      };
    } else {
      if (typeof parsed.demoConfig.feeEtb !== "number" || !Number.isFinite(parsed.demoConfig.feeEtb)) {
        parsed.demoConfig.feeEtb = this.feeEtb;
      }
      if (
        typeof parsed.demoConfig.processDelayMs !== "number" ||
        !Number.isFinite(parsed.demoConfig.processDelayMs)
      ) {
        parsed.demoConfig.processDelayMs = this.processDelayMs;
      }
    }
    if (!Array.isArray(parsed.events)) {
      parsed.events = [];
    }
    if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
      parsed.users = createSeedUsers();
    }
    parsed.merchants = (parsed.merchants ?? []).map((m) => ({
      ...m,
      simulatedBalanceEtb: typeof m.simulatedBalanceEtb === "number" ? m.simulatedBalanceEtb : 0,
    }));
    parsed.customers = (parsed.customers ?? []).map((c) => ({
      ...c,
      simulatedBalanceEtb: typeof c.simulatedBalanceEtb === "number" ? c.simulatedBalanceEtb : 1000,
    }));
    if (!Array.isArray(parsed.paymentRequests)) parsed.paymentRequests = [];
    if (!Array.isArray(parsed.transactions)) parsed.transactions = [];
    return parsed;
  }

  private loadLocal(): StoreData {
    try {
      if (!existsSync(DATA_FILE)) {
        const seed = createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
        this.writeLocal(seed);
        return seed;
      }
      const parsed = JSON.parse(readFileSync(DATA_FILE, "utf8")) as StoreData;
      return this.normalize(parsed);
    } catch {
      return createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
    }
  }

  /**
   * Synchronizes shared state from Vercel Private Blob across serverless instances.
   * No-op on single-process local runs without Blob tokens configured.
   */
  async sync(): Promise<void> {
    if (!this.useBlob) return;
    if (this.syncPromise) return this.syncPromise;
    this.syncPromise = (async () => {
      try {
        const res = await get(BLOB_PATHNAME, { access: "private", useCache: false });
        if (!res || res.statusCode !== 200 || !res.stream) {
          const seed = createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
          this.data = seed;
          this.dirty = true;
          await this.flush();
          return;
        }
        const text = await streamToUtf8(res.stream);
        const parsed = JSON.parse(text) as StoreData;
        this.data = this.normalize(parsed);
        this.dirty = false;
      } catch (err) {
        console.error("Blob store sync failed; retaining active state:", err);
      } finally {
        this.syncPromise = null;
      }
    })();
    return this.syncPromise;
  }

  /**
   * Persists modified state back to shared Vercel Private Blob before returning an HTTP response.
   */
  async flush(): Promise<void> {
    if (!this.useBlob || !this.dirty) return;
    try {
      await put(BLOB_PATHNAME, JSON.stringify(this.data), {
        access: "private",
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      this.dirty = false;
    } catch (err) {
      console.error("Blob store flush failed:", err);
    }
  }

  persist(): void {
    this.dirty = true;
    this.writeLocal(this.data);
  }

  reset(): StoreData {
    this.data = createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
    this.persist();
    return this.data;
  }

  private writeLocal(data: StoreData): void {
    try {
      writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
    } catch {
      // Keep running in-memory on read-only environments
    }
  }
}
