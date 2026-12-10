import type { PaymentProvider } from "./PaymentProvider.js";
import { DemoBankAAdapter } from "./DemoBankAAdapter.js";
import { DemoWalletBAdapter } from "./DemoWalletBAdapter.js";
import { SimulatedProviderAdapter } from "./SimulatedProviderAdapter.js";

/**
 * Registry mapping provider IDs to their PaymentProvider adapter implementation.
 * New real or sandbox provider adapters can be registered here without modifying
 * UniPay's core workflow or UI components.
 */
export class ProviderRegistry {
  private adapters = new Map<string, PaymentProvider>();
  private fallback: PaymentProvider;

  constructor() {
    this.fallback = new SimulatedProviderAdapter();
    this.register("prv_bank_a", new DemoBankAAdapter());
    this.register("prv_wallet_b", new DemoWalletBAdapter());
    this.register("prv_test", this.fallback);
  }

  register(providerId: string, adapter: PaymentProvider): void {
    this.adapters.set(providerId, adapter);
  }

  resolve(providerId?: string | null): PaymentProvider {
    if (!providerId) return this.fallback;
    return this.adapters.get(providerId) ?? this.fallback;
  }

  listAdapters(): Array<{ providerId: string; adapterName: string; isSimulated: boolean }> {
    return Array.from(this.adapters.entries()).map(([providerId, adapter]) => ({
      providerId,
      adapterName: adapter.adapterName,
      isSimulated: adapter.isSimulated,
    }));
  }
}
