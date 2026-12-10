import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { StoreData } from "./types.js";
import { createSeed, createSeedUsers } from "./seed.js";

const DATA_DIR = process.env.VERCEL
  ? join(tmpdir(), "unipay-demo")
  : join(__dirname, "..", "data");
const DATA_FILE = join(DATA_DIR, "store.json");

export class JsonStore {
  data: StoreData;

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
    this.data = this.load();
  }

  private load(): StoreData {
    try {
      if (!existsSync(DATA_FILE)) {
        const seed = createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
        this.write(seed);
        return seed;
      }
      const parsed = JSON.parse(readFileSync(DATA_FILE, "utf8")) as StoreData;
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
      return parsed;
    } catch {
      return createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
    }
  }

  persist(): void {
    this.write(this.data);
  }

  reset(): StoreData {
    this.data = createSeed(this.feeEtb, this.processDelayMs, this.publicAppUrl);
    this.persist();
    return this.data;
  }

  private write(data: StoreData): void {
    try {
      writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
    } catch {
      // Keep running in-memory on read-only environments
    }
  }
}
