import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { StoreData } from "./types.js";
import { createSeed } from "./seed.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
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
      parsed.demoConfig.feeEtb = this.feeEtb;
      parsed.demoConfig.processDelayMs = this.processDelayMs;
      if (!Array.isArray(parsed.events)) {
        parsed.events = [];
      }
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
