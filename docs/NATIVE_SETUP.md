# Native deployment setup

The app is built against the existing Bonjour Supabase project (`diyrbbtqrfqovnmvrpma`). **No native `.env` file or Mistral key is needed.** The public URL and publishable key are in `src/config/public.json`; these are intentionally public. Do not substitute a service-role key.

## Authentication

1. In Supabase Auth URL configuration, allow `com.bonjour.learning://auth/callback` and its recovery-query variant (`com.bonjour.learning://auth/callback**`). Keep the existing web redirects.
2. Keep Google enabled in Supabase. Native Google uses Supabase’s hosted OAuth callback and returns through the system browser; no Google secret is bundled in iOS.
3. Enable Apple for bundle ID `com.bonjour.learning` in the Apple developer account and Supabase provider configuration. Supabase must accept that native audience. iOS app configuration includes the Sign in with Apple entitlement. Keep existing web Apple settings where applicable.
4. Confirm email confirmation/recovery templates return through the allowlisted native redirect. Exercise cold and warm links on an actual installed build.

## Native account-deletion backend

The existing curriculum and mock SQL are reused, not replaced. Review and deploy this additive migration to the same project:

```sh
supabase link --project-ref diyrbbtqrfqovnmvrpma
supabase db push
supabase functions deploy native-apple-authorize
supabase functions deploy delete-account
```

Use an authenticated Supabase CLI. This repository’s migration set contains only the additive native token table; do not replay the PWA bootstrap or overwrite its schema. Review the CLI migration history before pushing against the existing project.

Set these **server-side Edge Function secrets**, never native app variables:

- `APPLE_TEAM_ID` — Apple developer team.
- `APPLE_KEY_ID` — Sign in with Apple key identifier.
- `APPLE_CLIENT_ID` — `com.bonjour.learning` for the native authorization code flow.
- `APPLE_PRIVATE_KEY` — matching Apple `.p8` key, multiline or escaped newlines.
- `NATIVE_TOKEN_ENCRYPTION_KEY` — 64 hexadecimal characters from a cryptographically secure 32-byte random value. Retain this key; rotating it requires reauthorizing existing Apple users or an explicit migration.

Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to deployed functions. The functions manually verify Bearer tokens with `auth.getUser`; gateway legacy JWT verification is disabled in config for compatibility with current publishable keys. The token table denies client access and stores encrypted Apple refresh tokens. Apple sign-in stores revocation authorization; deletion refuses to silently skip Apple revocation.

Test with a disposable account: upload a recording, submit practice work, delete the account, verify objects/account-owned rows disappear, and verify Apple authorization is revoked. Do not use a real learner account for acceptance testing. No production accounts were created during this build.

## Release handoff

Listing: **Bonjours**, SKU **bonjour-ios**, bundle ID **com.bonjour.learning**. Version 1.1.0 build 3. Complete the live authentication/deletion acceptance checks before distributing this update to testers. Update App Store privacy answers for account identity, learning content and optional uploaded audio. The in-app privacy link points to this repository’s `docs/PRIVACY.md`; publish it before release.

## Reference guidance

- [Supabase native deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
- [Supabase Sign in with Apple](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)
- [Apple login services](https://developer.apple.com/app-store/review/guidelines/#login-services)
- [Apple account deletion and revocation](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple)

Reviewed December 3, 2026.
