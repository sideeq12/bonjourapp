import {
  verifiedUser,
  appleSecret,
  decryptToken,
  response,
  cors,
} from "../_shared/native.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST")
    return response({ error: "Method not allowed" }, 405);
  try {
    const { client, user } = await verifiedUser(req);
    const body = await req.json();
    if (body.confirmation !== "DELETE")
      return response({ error: "Explicit confirmation required." }, 400);
    const signed = Date.parse(user.last_sign_in_at ?? "");
    if (!Number.isFinite(signed) || Date.now() - signed > 10 * 60 * 1000)
      return response(
        { error: "Sign in again shortly before deleting your account." },
        401,
      );
    if (user.identities?.some((i) => i.provider === "apple")) {
      const { data, error } = await client
        .from("bj_native_auth_tokens")
        .select("encrypted_refresh_token")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error || !data)
        return response(
          { error: "Reconnect with Apple before deleting this account." },
          409,
        );
      const revoked = await fetch("https://appleid.apple.com/auth/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: Deno.env.get("APPLE_CLIENT_ID")!,
          client_secret: await appleSecret(),
          token: await decryptToken(data.encrypted_refresh_token),
          token_type_hint: "refresh_token",
        }),
      });
      if (!revoked.ok)
        return response(
          { error: "Apple authorization could not be revoked. Please retry." },
          502,
        );
    }
    // Paths are derived only from the verified user, never from a client user_id.
    // Always drain page 0 after deleting, so pagination cannot skip shifted objects.
    const bucket = client.storage.from("bonjour-recordings");
    async function clean(prefix: string) {
      for (;;) {
        const { data, error } = await bucket.list(prefix, {
          limit: 100,
          offset: 0,
        });
        if (error) throw error;
        if (!data?.length) return;
        const files: string[] = [];
        for (const item of data) {
          const path = prefix + "/" + item.name;
          if (item.id) files.push(path);
          else await clean(path);
        }
        if (files.length) {
          const { error } = await bucket.remove(files);
          if (error) throw error;
        } else if (data.every((x) => !x.id)) return;
      }
    }
    await clean(user.id);
    const { error } = await client.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return response({ deleted: true });
  } catch {
    return response(
      {
        error:
          "Deletion could not finish. Your account is not confirmed deleted; please retry after signing in.",
      },
      400,
    );
  }
});
