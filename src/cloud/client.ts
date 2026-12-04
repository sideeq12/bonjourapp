import "../auth/nativeCrypto";
import "react-native-url-polyfill/auto";
import { createClient, processLock } from "@supabase/supabase-js";
import { secureStorage } from "../auth/secureStorage";
import config from "../config/public.json";
export const AUTH_STORAGE_KEY = `sb-${new URL(config.url).hostname.split(".")[0]}-auth-token`;
const timedFetch: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  init?.signal?.addEventListener("abort", abort);
  const timeout = setTimeout(abort, 20000);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    init?.signal?.removeEventListener("abort", abort);
  }
};
export const supabase = createClient(config.url, config.publishableKey, {
  auth: {
    storage: secureStorage,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "pkce",
    lock: processLock,
  },
  global: { fetch: timedFetch },
});
export function checked<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}
export const message = (e: unknown) =>
  e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Could not complete this action. Please retry.";

import { identityToken } from "./scope";
let privateToken = "",
  privateClient = supabase;
// Freeze the JWT for each client. A delayed request must never adopt a new
// account's credentials while still carrying the previous account's payload.
export function accountClient() {
  const token = identityToken();
  if (token !== privateToken) {
    privateToken = token;
    privateClient = createClient(config.url, config.publishableKey, {
      accessToken: async () => token,
      global: { fetch: timedFetch },
    });
  }
  return privateClient;
}
