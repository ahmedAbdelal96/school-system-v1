import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export type TenantRequestContext = {
  schoolId: string | null;
  bypass: boolean;
};

@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<TenantRequestContext>();

  run<T>(schoolId: string | null, callback: () => T): T {
    return this.storage.run({ schoolId, bypass: false }, callback);
  }

  /**
   * Explicit system/platform scope: cross-school access is intentional here
   * (pre-auth lookups, verified webhooks/devices, cron/queue jobs that then
   * re-scope per school). Callers must verify identity/signature first and
   * keep the bypassed section as small as possible. Unlike the previous
   * implementation this always installs a store, so "no context at all"
   * stays distinguishable from "explicitly bypassed".
   */
  runWithoutEnforcement<T>(callback: () => T): T {
    const current = this.storage.getStore();
    return this.storage.run(
      { schoolId: current?.schoolId ?? null, bypass: true },
      callback,
    );
  }

  runAsSystem<T>(callback: () => T): T {
    return this.storage.run({ schoolId: null, bypass: true }, callback);
  }

  getSchoolId(): string | null {
    return this.storage.getStore()?.schoolId ?? null;
  }

  isBypassed(): boolean {
    return this.storage.getStore()?.bypass ?? false;
  }

  hasContext(): boolean {
    return this.storage.getStore() !== undefined;
  }
}
