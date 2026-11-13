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

  runWithoutEnforcement<T>(callback: () => T): T {
    const current = this.storage.getStore();

    if (!current) {
      return callback();
    }

    return this.storage.run({ ...current, bypass: true }, callback);
  }

  getSchoolId(): string | null {
    return this.storage.getStore()?.schoolId ?? null;
  }

  isBypassed(): boolean {
    return this.storage.getStore()?.bypass ?? false;
  }
}
