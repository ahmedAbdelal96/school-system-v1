import { Injectable, Logger } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export type TenantRequestContext = {
  schoolId: string | null;
  bypass: boolean;
  bypassReason?: string;
};

@Injectable()
export class TenantContextService {
  private readonly logger = new Logger(TenantContextService.name);
  private readonly storage = new AsyncLocalStorage<TenantRequestContext>();

  run<T>(schoolId: string | null, callback: () => T): T {
    return this.runWithStore({ schoolId, bypass: false }, callback);
  }

  /**
   * Explicit system/platform scope: cross-school access is intentional here
   * (pre-auth lookups, verified webhooks/devices, cron/queue jobs that then
   * re-scope per school). Callers must verify identity/signature first and
   * keep the bypassed section as small as possible. Unlike the previous
   * implementation this always installs a store, so "no context at all"
   * stays distinguishable from "explicitly bypassed".
   *
   * A reason is required so every cross-school section is auditable in logs.
   */
  runWithoutEnforcement<T>(callback: () => T, reason = 'unspecified'): T {
    const current = this.storage.getStore();
    this.logger.debug(`Tenant enforcement bypassed: ${reason}`);
    return this.runWithStore(
      { schoolId: current?.schoolId ?? null, bypass: true, bypassReason: reason },
      callback,
    );
  }

  runAsSystem<T>(callback: () => T, reason = 'unspecified'): T {
    this.logger.debug(`Tenant enforcement bypassed (system): ${reason}`);
    return this.runWithStore({ schoolId: null, bypass: true, bypassReason: reason }, callback);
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

  /**
   * Run the callback inside the store, and — critically — keep lazy
   * thenables bound to it.
   *
   * Prisma queries are lazy PrismaPromises: the tenant-enforcement
   * extension only runs when the promise is awaited. Returning such a
   * promise out of the context scope (the root cause of the upsert
   * cross-school takeover) used to execute it later under whatever
   * context happened to be active at await time. Wrapping the returned
   * thenable re-enters the captured store before delegating `then`, so
   * execution always sees the context the query was created under.
   */
  private runWithStore<T>(store: TenantRequestContext, callback: () => T): T {
    const result = this.storage.run(store, callback);

    // Native promises already propagate AsyncLocalStorage correctly and
    // must not be wrapped (wrapping would leak this store into the
    // caller's continuations). Only lazy thenables such as PrismaPromise
    // (not a Promise instance) need binding to the captured store.
    if (
      !result ||
      result instanceof Promise ||
      typeof (result as { then?: unknown }).then !== 'function'
    ) {
      return result;
    }

    const thenable = result as unknown as PromiseLike<unknown> & {
      catch?: (onRejected?: (reason: unknown) => unknown) => PromiseLike<unknown>;
      finally?: (onFinally?: () => void) => PromiseLike<unknown>;
    };

    // Execute the lazy query under the captured store, but run the
    // caller's continuations back under the caller's own store so this
    // context never leaks past the await.
    const bind = <F extends ((...args: never[]) => unknown) | undefined>(
      callerStore: TenantRequestContext | undefined,
      fn: F,
    ): F =>
      (typeof fn === 'function'
        ? (...args: never[]) =>
            callerStore
              ? this.storage.run(callerStore, () => fn(...args))
              : this.storage.exit(() => fn(...args))
        : fn) as F;

    const wrapped = {
      then: (onFulfilled?: unknown, onRejected?: unknown) => {
        const callerStore = this.storage.getStore();
        return this.storage.run(store, () =>
          thenable.then(
            bind(callerStore, onFulfilled as (value: unknown) => unknown),
            bind(callerStore, onRejected as (reason: unknown) => unknown),
          ),
        );
      },
      catch: (onRejected?: (reason: unknown) => unknown) => {
        const callerStore = this.storage.getStore();
        return this.storage.run(store, () =>
          thenable.catch
            ? thenable.catch(bind(callerStore, onRejected))
            : thenable.then(undefined, bind(callerStore, onRejected)),
        );
      },
      finally: (onFinally?: () => void) => {
        const callerStore = this.storage.getStore();
        return this.storage.run(store, () =>
          thenable.finally
            ? thenable.finally(bind(callerStore, onFinally))
            : thenable.then(
                (value) => {
                  bind(callerStore, onFinally)?.();
                  return value;
                },
                (error) => {
                  bind(callerStore, onFinally)?.();
                  throw error;
                },
              ),
        );
      },
    };

    return wrapped as T;
  }
}
