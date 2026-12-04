let epoch = 0,
  identity: string | null = null,
  token: string | null = null;
export function changeIdentity(id: string | null, accessToken?: string) {
  if (id !== identity) {
    identity = id;
    epoch++;
  }
  token = accessToken ?? null;
}
export function invalidateIdentity() {
  epoch++;
  identity = null;
  token = null;
}
export function identityToken() {
  if (!token) throw Error("Sign in to use your account.");
  return token;
}
export function accountScope() {
  if (!identity) throw Error("Sign in to use your account learning space.");
  const owner = identity,
    generation = epoch;
  return {
    owner,
    assert() {
      if (owner !== identity || generation !== epoch)
        throw Error("Account changed. Reopen this activity.");
    },
  };
}
