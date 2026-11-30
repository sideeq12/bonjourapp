import { decode, type State } from "./learning.ts";
export const STORAGE_KEY = "bonjour.device.v1";
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
export function createDeviceStore(adapter: KeyValueStore) {
  let queue = Promise.resolve();
  return {
    load: async () => decode(await adapter.getItem(STORAGE_KEY)),
    persist: (state: State) => {
      const snapshot = JSON.stringify(state);
      queue = queue
        .catch(() => {})
        .then(() => adapter.setItem(STORAGE_KEY, snapshot));
      return queue;
    },
  };
}
