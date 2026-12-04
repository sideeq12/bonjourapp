import * as Crypto from "expo-crypto";
// Supabase PKCE needs secure entropy and SHA-256 in Hermes, not Math.random
// or the SDK's plain-challenge fallback. Preserve a full platform WebCrypto API.
const existing = globalThis.crypto;
if (!existing?.getRandomValues || !existing?.subtle?.digest) {
  const supported: Record<string, Crypto.CryptoDigestAlgorithm> = {
    "SHA-256": Crypto.CryptoDigestAlgorithm.SHA256,
    "SHA-384": Crypto.CryptoDigestAlgorithm.SHA384,
    "SHA-512": Crypto.CryptoDigestAlgorithm.SHA512,
    "SHA-1": Crypto.CryptoDigestAlgorithm.SHA1,
  };
  const native = {
    getRandomValues:
      existing?.getRandomValues?.bind(existing) ?? Crypto.getRandomValues,
    randomUUID: existing?.randomUUID?.bind(existing) ?? Crypto.randomUUID,
    subtle: existing?.subtle ?? {
      digest: async (
        algorithm: string | { name: string },
        data: BufferSource,
      ) => {
        const name = typeof algorithm === "string" ? algorithm : algorithm.name;
        const selected = supported[name.toUpperCase()];
        if (!selected) throw Error("Unsupported digest algorithm.");
        return Crypto.digest(selected, data);
      },
    },
  };
  Object.defineProperty(globalThis, "crypto", {
    value: native,
    configurable: true,
  });
}
