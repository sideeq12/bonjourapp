-- Additive native account-deletion support. No curriculum/progress tables change.
begin;
create table if not exists public.bj_native_auth_tokens (
 user_id uuid primary key references auth.users(id) on delete cascade,
 provider text not null check(provider='apple'),
 encrypted_refresh_token text not null,
 updated_at timestamptz not null default now()
);
alter table public.bj_native_auth_tokens enable row level security;
revoke all on public.bj_native_auth_tokens from public,anon,authenticated;
grant select,insert,update,delete on public.bj_native_auth_tokens to service_role;
comment on table public.bj_native_auth_tokens is 'Server-only encrypted provider revocation tokens. Never expose to mobile or browser roles.';
commit;
