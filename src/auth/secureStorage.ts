import { credentialChunks } from "./credentialCodec";
import * as SecureStore from "expo-secure-store";
// Sessions can exceed the platform item limit. A fresh generation is committed
// only after all chunks exist; the manifest never points to a partial session.
const queues = new Map<string, Promise<unknown>>();
function serialize<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve())
    .catch(() => {})
    .then(work);
  queues.set(key, next);
  return next;
}
const manifestKey = (key: string) => `bj.auth.${key.replace(/[^\w.-]/g, "_")}`;
async function manifest(key: string) {
  const raw = await SecureStore.getItemAsync(manifestKey(key));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (
      typeof value.generation !== "string" ||
      !/^[-\w]+$/.test(value.generation) ||
      !Number.isInteger(value.count) ||
      value.count < 1 ||
      value.count > 200
    )
      return null;
    return value as { generation: string; count: number };
  } catch {
    return null;
  }
}
async function erase(
  key: string,
  m: { generation: string; count: number } | null,
) {
  if (m)
    await Promise.all(
      Array.from({ length: m.count }, (_, i) =>
        SecureStore.deleteItemAsync(`${manifestKey(key)}.${m.generation}.${i}`),
      ),
    );
}
export const secureStorage = {
  getItem: (key: string) =>
    serialize(key, async () => {
      const m = await manifest(key);
      if (!m) return null;
      const chunks = await Promise.all(
        Array.from({ length: m.count }, (_, i) =>
          SecureStore.getItemAsync(`${manifestKey(key)}.${m.generation}.${i}`),
        ),
      );
      return chunks.every((x) => x !== null) ? chunks.join("") : null;
    }),
  setItem: (key: string, value: string) =>
    serialize(key, async () => {
      const previous = await manifest(key);
      const generation = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const chunks = credentialChunks(value);
      for (let i = 0; i < chunks.length; i++)
        await SecureStore.setItemAsync(
          `${manifestKey(key)}.${generation}.${i}`,
          chunks[i],
          {
            keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
          },
        );
      await SecureStore.setItemAsync(
        manifestKey(key),
        JSON.stringify({ generation, count: chunks.length }),
        { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY },
      );
      await erase(key, previous);
    }),
  removeItem: (key: string) =>
    serialize(key, async () => {
      const m = await manifest(key);
      await SecureStore.deleteItemAsync(manifestKey(key));
      await erase(key, m);
    }),
};
