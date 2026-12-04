import { createClient } from "npm:@supabase/supabase-js@2";
import {
  SignJWT,
  importPKCS8,
  createRemoteJWKSet,
  jwtVerify,
} from "npm:jose@6";
export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export function response(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
export function admin() {
  const url = Deno.env.get("SUPABASE_URL"),
    key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw Error("Server configuration is incomplete.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function verifiedUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "");
  if (!token) throw Error("Authentication required.");
  const client = admin();
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw Error("Authentication required.");
  return { client, user: data.user };
}
export async function appleSecret() {
  const key = Deno.env.get("APPLE_PRIVATE_KEY")?.replace(/\\n/g, "\n"),
    team = Deno.env.get("APPLE_TEAM_ID"),
    keyId = Deno.env.get("APPLE_KEY_ID"),
    clientId = Deno.env.get("APPLE_CLIENT_ID");
  if (!key || !team || !keyId || !clientId)
    throw Error("Apple server configuration is incomplete.");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: keyId })
    .setIssuer(team)
    .setSubject(clientId)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(await importPKCS8(key, "ES256"));
}
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function tokenKey() {
  const raw = Deno.env.get("NATIVE_TOKEN_ENCRYPTION_KEY");
  if (!raw || !/^[\da-f]{64}$/i.test(raw))
    throw Error("Token encryption is not configured.");
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(raw.match(/../g)!, (h) => parseInt(h, 16)),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encryptToken(token: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    bytes = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await tokenKey(),
      new TextEncoder().encode(token),
    );
  return encode(iv) + "." + encode(new Uint8Array(bytes));
}
export async function decryptToken(value: string) {
  const [iv, data] = value.split(".");
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(iv) },
    await tokenKey(),
    decode(data),
  );
  return new TextDecoder().decode(bytes);
}

const appleKeys = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys"),
);
export async function verifyAppleSubject(token: string, subject: string) {
  const { payload } = await jwtVerify(token, appleKeys, {
    issuer: "https://appleid.apple.com",
    audience: Deno.env.get("APPLE_CLIENT_ID")!,
  });
  if (!subject || payload.sub !== subject)
    throw Error("Apple identity mismatch.");
}
