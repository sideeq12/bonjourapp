import {
  verifiedUser,
  appleSecret,
  encryptToken,
  verifyAppleSubject,
  response,
  cors,
} from "../_shared/native.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST")
    return response({ error: "Method not allowed" }, 405);
  try {
    const { client, user } = await verifiedUser(req);
    if (!user.identities?.some((i) => i.provider === "apple"))
      return response({ error: "Apple identity required." }, 403);
    if (
      !Number.isFinite(Date.parse(user.last_sign_in_at ?? "")) ||
      Date.now() - Date.parse(user.last_sign_in_at ?? "") > 10 * 60 * 1000
    )
      return response(
        { error: "Sign in again before updating Apple authorization." },
        401,
      );
    const { code } = await req.json();
    if (typeof code !== "string" || code.length > 4096)
      return response({ error: "Invalid authorization code." }, 400);
    const result = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: Deno.env.get("APPLE_CLIENT_ID")!,
        client_secret: await appleSecret(),
      }),
    });
    const data = await result.json();
    if (!result.ok || typeof data.refresh_token !== "string")
      return response(
        {
          error:
            "Apple authorization could not be stored. Reconnect with Apple.",
        },
        400,
      );
    await verifyAppleSubject(
      data.id_token,
      user.identities!.find((i) => i.provider === "apple")?.identity_data
        ?.sub ?? "",
    );
    const { error } = await client
      .from("bj_native_auth_tokens")
      .upsert({
        user_id: user.id,
        provider: "apple",
        encrypted_refresh_token: await encryptToken(data.refresh_token),
        updated_at: new Date().toISOString(),
      });
    if (error) throw error;
    return response({ stored: true });
  } catch {
    return response(
      { error: "Apple authorization is unavailable. Retry after signing in." },
      400,
    );
  }
});
