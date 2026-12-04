import { secureStorage } from "./secureStorage";
import { callbackParameters, onceAsync } from "./callback";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, Linking, Platform } from "react-native";
import type { Session } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import * as Apple from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { supabase, message, AUTH_STORAGE_KEY } from "../cloud/client";
import { clearPrivate } from "../cloud/cache";
import { changeIdentity, invalidateIdentity } from "../cloud/scope";
export const AUTH_REDIRECT = "com.bonjour.learning://auth/callback";
WebBrowser.maybeCompleteAuthSession();
export const completeAuthUrl = onceAsync(async (url: string) => {
  const p = callbackParameters(url);
  if (!p) return false;
  try {
    if (p.has("error"))
      throw Error(
        "This sign-in link expired or was cancelled. Please try again.",
      );
    if (p.get("code")) {
      const r = await supabase.auth.exchangeCodeForSession(p.get("code")!);
      if (r.error) throw r.error;
    } else if (p.get("token_hash")) {
      const type = p.get("type");
      if (
        !["signup", "recovery", "email", "email_change", "invite"].includes(
          type ?? "",
        )
      )
        throw Error("Invalid sign-in link.");
      const r = await supabase.auth.verifyOtp({
        token_hash: p.get("token_hash")!,
        type: type as any,
      });
      if (r.error) throw r.error;
    } else if (p.get("access_token") && p.get("refresh_token")) {
      const r = await supabase.auth.setSession({
        access_token: p.get("access_token")!,
        refresh_token: p.get("refresh_token")!,
      });
      if (r.error) throw r.error;
    } else throw Error("This sign-in link is invalid or expired.");
    return p.get("type") === "recovery" ? "recovery" : true;
  } catch (e) {
    throw Error(
      "Could not complete sign-in. The link may be expired; request a new link.",
    );
  }
});

type Auth = {
  session: Session | null;
  ready: boolean;
  recovery: boolean;
  error: string | null;
  dismissError: () => void;
  finishRecovery: () => void;
  signOut: () => Promise<void>;
  google: () => Promise<void>;
  apple: () => Promise<void>;
};
const Context = createContext<Auth>(null as any);
export const useAuth = () => useContext(Context);
export function AuthProvider({ children }: React.PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [recovery, setRecovery] = useState(false),
    [error, setError] = useState<string | null>(null);
  const owner = useRef<string | null>(null),
    generation = useRef(0);
  useEffect(() => {
    let live = true;
    const apply = (s: Session | null) => {
      if (!live) return;
      generation.current++;
      const previous = owner.current;
      owner.current = s?.user.id ?? null;
      changeIdentity(owner.current, s?.access_token);
      setSession(s);
      setReady(true);
      if (previous && previous !== owner.current)
        void clearPrivate(previous).catch(() =>
          setError(
            "Private device caches could not be cleared. Please retry sign-out.",
          ),
        );
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "INITIAL_SESSION" && generation.current > 0) return;
      apply(s);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    const initial = generation.current;
    void supabase.auth
      .getSession()
      .then(({ data, error: e }) => {
        if (live && generation.current === initial) {
          if (e) setError(message(e));
          apply(data.session);
        }
      })
      .catch(() => {
        if (live && generation.current === initial) {
          setError(
            "Your session could not be restored. Sign in again after unlocking your device.",
          );
          setReady(true);
        }
      });
    const handle = async (url: string) => {
      try {
        const result = await completeAuthUrl(url);
        if (result === "recovery") setRecovery(true);
        if (result) {
          const { data } = await supabase.auth.getSession();
          apply(data.session);
        }
      } catch (e) {
        if (live) setError(message(e));
      }
    };
    void Linking.getInitialURL().then((url) => {
      if (url) void handle(url);
    });
    const link = Linking.addEventListener("url", ({ url }) => void handle(url));
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        void supabase.auth.getSession().then(({ data }) => {
          if (live && data.session?.user.id === owner.current)
            setSession(data.session);
        });
      } else supabase.auth.stopAutoRefresh();
    });
    supabase.auth.startAutoRefresh();
    return () => {
      live = false;
      subscription.unsubscribe();
      link.remove();
      app.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);
  const signOut = async () => {
    const previous = owner.current;
    generation.current++;
    owner.current = null;
    invalidateIdentity();
    setSession(null);
    setRecovery(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } finally {
      await secureStorage.removeItem(AUTH_STORAGE_KEY);
      if (previous) await clearPrivate(previous);
    }
  };
  const google = async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: AUTH_REDIRECT, skipBrowserRedirect: true },
    });
    if (error) throw error;
    if (!data.url) throw Error("Google sign-in is unavailable.");
    const result = await WebBrowser.openAuthSessionAsync(
      data.url,
      AUTH_REDIRECT,
    );
    if (result.type === "success") {
      await completeAuthUrl(result.url);
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        generation.current++;
        changeIdentity(data.session.user.id, data.session.access_token);
        owner.current = data.session.user.id;
        setSession(data.session);
      }
    } else if (result.type !== "cancel" && result.type !== "dismiss")
      throw Error("Google sign-in did not finish.");
  };
  const apple = async () => {
    if (Platform.OS !== "ios" || !(await Apple.isAvailableAsync()))
      throw Error("Sign in with Apple is unavailable on this device.");
    const nonce = Crypto.randomUUID();
    const hashed = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      nonce,
    );
    try {
      const c = await Apple.signInAsync({
        requestedScopes: [
          Apple.AppleAuthenticationScope.FULL_NAME,
          Apple.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashed,
      });
      if (!c.identityToken)
        throw Error("Apple did not return an identity token.");
      const { error } = await supabase.auth.signInWithIdToken({
        provider: "apple",
        token: c.identityToken,
        nonce,
      });
      if (error) throw error;
      if (c.authorizationCode) {
        const { error: storeError } = await supabase.functions.invoke(
          "native-apple-authorize",
          { body: { code: c.authorizationCode } },
        );
        if (storeError)
          setError(
            "Signed in with Apple. Reconnect with Apple before deleting your account if server authorization storage is unavailable.",
          );
      }
      const name = [c.fullName?.givenName, c.fullName?.familyName]
        .filter(Boolean)
        .join(" ");
      if (name)
        await supabase.auth.updateUser({ data: { display_name: name } });
    } catch (e) {
      if ((e as any)?.code === "ERR_REQUEST_CANCELED") return;
      throw e;
    }
  };
  return (
    <Context.Provider
      value={{
        session,
        ready,
        recovery,
        error,
        dismissError: () => setError(null),
        finishRecovery: () => setRecovery(false),
        signOut,
        google,
        apple,
      }}
    >
      {children}
    </Context.Provider>
  );
}
