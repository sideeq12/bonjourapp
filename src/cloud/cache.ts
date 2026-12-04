import AsyncStorage from "@react-native-async-storage/async-storage";
const prefix = "bonjour.native.v2.";
let writes = Promise.resolve();
export const cacheKey = (owner: string, key: string) =>
  `${prefix}${owner}.${key}`;
export async function readCache<T>(
  owner: string,
  key: string,
): Promise<T | null> {
  const raw = await AsyncStorage.getItem(cacheKey(owner, key));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export function writeCache(owner: string, key: string, value: unknown) {
  const snapshot = JSON.stringify(value);
  const operation = writes
    .catch(() => {})
    .then(() => AsyncStorage.setItem(cacheKey(owner, key), snapshot));
  writes = operation;
  return operation;
}
export async function clearPrivate(owner: string) {
  await writes.catch(() => {});
  const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
    k.startsWith(cacheKey(owner, "")),
  );
  if (keys.length) await AsyncStorage.multiRemove(keys);
}
export async function removeCache(owner: string, key: string) {
  await writes.catch(() => {});
  await AsyncStorage.removeItem(cacheKey(owner, key));
}
