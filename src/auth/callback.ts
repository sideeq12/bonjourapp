export function callbackParameters(url: string) {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw Error("Invalid sign-in link.");
  }
  if (
    u.protocol !== "com.bonjour.learning:" ||
    u.hostname !== "auth" ||
    u.pathname !== "/callback"
  )
    return null;
  const params = new URLSearchParams(u.search);
  new URLSearchParams(u.hash.replace(/^#/, "")).forEach((value, key) => {
    if (!params.has(key)) params.set(key, value);
  });
  return params;
}
export function onceAsync<T>(work: (key: string) => Promise<T>) {
  const pending = new Map<string, Promise<T>>();
  return (key: string) => {
    let result = pending.get(key);
    if (!result) {
      result = Promise.resolve().then(() => work(key));
      pending.set(key, result);
    }
    return result;
  };
}
