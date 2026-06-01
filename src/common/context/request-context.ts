import { AsyncLocalStorage } from 'async_hooks';

export interface RequestStore {
  requestId: string;
  userId?: string;
}

export class RequestContext {
  private static storage = new AsyncLocalStorage<RequestStore>();

  static run(store: RequestStore, callback: () => void) {
    this.storage.run(store, callback);
  }

  static getStore(): RequestStore | undefined {
    return this.storage.getStore();
  }

  static getRequestId(): string | undefined {
    return this.storage.getStore()?.requestId;
  }

  static getUserId(): string | undefined {
    return this.storage.getStore()?.userId;
  }

  static setUserId(userId: string) {
    const store = this.storage.getStore();
    if (store) {
      store.userId = userId;
    }
  }
}
