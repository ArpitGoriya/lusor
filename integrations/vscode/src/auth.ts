import { validateApiKey } from './url';

export const LUSOR_API_KEY_SECRET = 'lusor.apiKey';

export interface SecretStorageLike {
  get(key: string): Thenable<string | undefined> | Promise<string | undefined>;
  store(key: string, value: string): Thenable<void> | Promise<void>;
  delete(key: string): Thenable<void> | Promise<void>;
  onDidChange?: (listener: (event: { readonly key: string }) => unknown) => { dispose(): void };
}

export interface AuthStore {
  getApiKey(): Promise<string | undefined>;
  hasApiKey(): Promise<boolean>;
  setApiKey(rawKey: string): Promise<void>;
  clearApiKey(): Promise<void>;
  onDidChange(listener: () => void): { dispose(): void };
}

export function createAuthStore(secrets: SecretStorageLike): AuthStore {
  const listeners = new Set<() => void>();
  const notify = (): void => {
    for (const listener of listeners) {
      listener();
    }
  };

  const secretSubscription = secrets.onDidChange?.((event) => {
    if (event.key === LUSOR_API_KEY_SECRET) {
      notify();
    }
  });

  return {
    async getApiKey(): Promise<string | undefined> {
      const value = await secrets.get(LUSOR_API_KEY_SECRET);
      if (typeof value !== 'string') return undefined;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    },

    async hasApiKey(): Promise<boolean> {
      const key = await this.getApiKey();
      return key !== undefined;
    },

    async setApiKey(rawKey: string): Promise<void> {
      const cleaned = validateApiKey(rawKey);
      await secrets.store(LUSOR_API_KEY_SECRET, cleaned);
      if (!secretSubscription) {
        notify();
      }
    },

    async clearApiKey(): Promise<void> {
      await secrets.delete(LUSOR_API_KEY_SECRET);
      if (!secretSubscription) {
        notify();
      }
    },

    onDidChange(listener: () => void): { dispose(): void } {
      listeners.add(listener);
      return {
        dispose(): void {
          listeners.delete(listener);
        },
      };
    },
  };
}
