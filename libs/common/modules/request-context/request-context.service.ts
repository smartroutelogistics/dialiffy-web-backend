import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

type RequestContextType = {
  userId?: string;
  ip?: string;
  [key: string]: any;
};

@Injectable()
export class RequestContextService {
  private readonly als = new AsyncLocalStorage<RequestContextType>();

  run(context: RequestContextType, callback: (...args: any[]) => void) {
    this.als.run(context, callback);
  }

  get<T extends keyof RequestContextType>(key: T): RequestContextType[T] {
    const store = this.als.getStore();
    return store?.[key] as T;
  }

  set<T extends keyof RequestContextType>(
    key: T,
    value: RequestContextType[T],
  ) {
    const store = this.als.getStore();
    if (store) {
      store[key] = value;
    }
  }

  getAll(): RequestContextType | undefined {
    return this.als.getStore();
  }
}
