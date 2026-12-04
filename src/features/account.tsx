import * as AppleAuthentication from "expo-apple-authentication";
import React, { useState, useEffect } from "react";
import { Alert, View, Linking, Platform } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Page, T, Card, Button, Eyebrow, Bar, s, c } from "../ui/theme";
import { Input, Disclaimer } from "./common";
import { useAuth, AUTH_REDIRECT } from "../auth/AuthProvider";
import { useCloud } from "../cloud/CloudProvider";
import { useBonjour } from "../state";
import { supabase, message } from "../cloud/client";
import { accountScope } from "../cloud/scope";
import { readCache, writeCache, removeCache } from "../cloud/cache";
import type { Plan } from "../cloud/models";
export function Account({ navigation }: any) {
  const auth = useAuth(),
    cloud = useCloud(),
    local = useBonjour();
  const [mode, setMode] = useState("signin"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const recovery = auth.recovery;
  const action = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () =>
    action(async () => {
      if (recovery) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        auth.finishRecovery();
        setPassword("");
        setNotice("Password updated.");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: AUTH_REDIRECT + "?type=recovery" },
        );
        if (error) throw error;
        setNotice(
          "If this address has an account, a recovery email is on its way. Open its link on this device.",
        );
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: AUTH_REDIRECT,
            data: { display_name: name.trim() || undefined },
          },
        });
        if (error) throw error;
        setPassword("");
        setNotice(
          data.session
            ? "Account created."
            : "Check your email to confirm your account, then return here.",
        );
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data.session) {
          setPassword("");
          await cloud.refresh();
          setNotice(
            "Signed in. Your account study plan is loaded separately from guest data.",
          );
        }
      }
    });
  return (
    <Page>
      <Eyebrow>YOUR BONJOUR ACCOUNT</Eyebrow>
      <T heading>
        {recovery
          ? "Choose a new password."
          : auth.session
            ? "Your learning travels with you."
            : mode === "signup"
              ? "Start your next chapter."
              : mode === "forgot"
                ? "Reset your password."
                : "Welcome back."}
      </T>
      {auth.error && (
        <Card style={{ backgroundColor: c.wrong }}>
          <T accessibilityRole="alert">{auth.error}</T>
          <Button secondary title="Dismiss" onPress={auth.dismissError} />
        </Card>
      )}
      {auth.session && !recovery ? (
        <>
          <Card>
            <T>Signed in as {auth.session.user.email ?? "a learner"}.</T>
            <T style={s.small}>
              Account progress and study plans sync with the PWA. Legacy
              two-module scores are not imported as verified passes.
            </T>
            <Button
              title="My study plan"
              onPress={() => navigation.navigate("StudyPlan")}
            />
            <Button
              secondary
              title="Sync now"
              disabled={busy}
              onPress={() => action(() => cloud.refresh())}
            />
            {local.state.profile && (
              <Button
                secondary
                title="Use this device’s guest study plan for my account"
                disabled={busy}
                onPress={() =>
                  Alert.alert(
                    "Replace account study plan?",
                    "Your existing account plan will be replaced with the guest plan on this device. Module progress is unaffected.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Replace study plan",
                        onPress: () =>
                          void action(() =>
                            cloud.savePlan(local.state.profile!),
                          ),
                      },
                    ],
                  )
                }
              />
            )}
            <Button
              secondary
              title="Sign out"
              onPress={() =>
                Alert.alert(
                  "Sign out?",
                  "Private device caches and unsynced drafts are cleared. Work already saved to your account remains.",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Sign out",
                      onPress: () => void action(auth.signOut),
                    },
                  ],
                )
              }
            />
            <Button
              secondary
              title="Delete my account"
              onPress={() => navigation.navigate("DeleteAccount")}
            />
          </Card>
        </>
      ) : (
        <>
          {!recovery && (
            <View style={{ gap: 12 }}>
              <Button
                secondary
                title="Continue with Google"
                disabled={busy}
                onPress={() => void action(auth.google)}
              />
              {Platform.OS === "ios" && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={
                    AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
                  }
                  buttonStyle={
                    AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={8}
                  style={{ height: 52, width: "100%" }}
                  accessibilityLabel="Continue with Apple"
                  accessibilityState={{ disabled: busy }}
                  onPress={() => {
                    if (!busy) void action(auth.apple);
                  }}
                />
              )}
              <T style={s.small}>Or use email</T>
              {mode === "signup" && (
                <Input
                  accessibilityLabel="Display name (optional)"
                  placeholder="Display name (optional)"
                  value={name}
                  maxLength={40}
                  onChangeText={setName}
                />
              )}
              <Input
                accessibilityLabel="Account email"
                placeholder="Email"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          )}
          {(recovery || mode !== "forgot") && (
            <Input
              accessibilityLabel={recovery ? "New password" : "Password"}
              placeholder="Password · at least 8 characters"
              secureTextEntry
              autoCapitalize="none"
              autoComplete={
                mode === "signup" || recovery
                  ? "new-password"
                  : "current-password"
              }
              value={password}
              onChangeText={setPassword}
            />
          )}
          <Button
            disabled={
              busy ||
              (!recovery && !email.trim()) ||
              ((recovery || mode !== "forgot") && password.length < 8)
            }
            title={
              busy
                ? "Please wait…"
                : recovery
                  ? "Save new password"
                  : mode === "signup"
                    ? "Create account"
                    : mode === "forgot"
                      ? "Send recovery email"
                      : "Sign in"
            }
            onPress={submit}
          />
          {!recovery && (
            <>
              <Button
                secondary
                title={
                  mode === "signup"
                    ? "Already have an account? Sign in"
                    : "Create an account"
                }
                onPress={() => setMode(mode === "signup" ? "signin" : "signup")}
              />
              <Button
                secondary
                title={
                  mode === "forgot" ? "Back to sign in" : "Forgot password?"
                }
                onPress={() => setMode(mode === "forgot" ? "signin" : "forgot")}
              />
            </>
          )}
        </>
      )}
      <T accessibilityLiveRegion="polite">{notice}</T>
      <Disclaimer />
    </Page>
  );
}
export function DeleteAccount() {
  const auth = useAuth();
  const [confirmation, setConfirmation] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const emailProvider = auth.session?.user.identities?.some(
    (i) => i.provider === "email",
  );
  const remove = async () => {
    setBusy(true);
    setError("");
    const scope = accountScope();
    try {
      if (emailProvider) {
        const { error } = await supabase.auth.signInWithPassword({
          email: auth.session!.user.email!,
          password,
        });
        if (error) throw error;
        scope.assert();
      }
      const { error } = await supabase.functions.invoke("delete-account", {
        body: { confirmation: "DELETE" },
      });
      if (error)
        throw Error(
          "Account deletion could not finish. Sign in again, then retry. Your account is not confirmed deleted.",
        );
      await auth.signOut();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <T heading>Delete your Bonjour account?</T>
      <T>
        This permanently removes your account, module progress, attempts,
        submitted writing, and private recordings. Curriculum content and other
        accounts are unaffected.
      </T>
      <T>
        For security, sign in again shortly before deleting. If you use Apple,
        reconnect with Apple first so its authorization can be revoked.
      </T>
      {emailProvider && (
        <Input
          accessibilityLabel="Confirm account password"
          placeholder="Your account password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      )}
      <Input
        accessibilityLabel="Type DELETE to confirm account deletion"
        placeholder="Type DELETE"
        autoCapitalize="characters"
        value={confirmation}
        onChangeText={setConfirmation}
      />
      <Button
        title={busy ? "Deleting account…" : "Permanently delete my account"}
        disabled={
          busy || confirmation !== "DELETE" || (!!emailProvider && !password)
        }
        onPress={() =>
          Alert.alert(
            "Permanently delete your account?",
            "This cannot be undone.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete account",
                style: "destructive",
                onPress: () => void remove(),
              },
            ],
          )
        }
      />
      <T accessibilityRole="alert">{error}</T>
    </Page>
  );
}
const steps = [
  {
    key: "name",
    title: "First, what should we call you?",
    sub: "Let’s make this learning space yours.",
  },
  {
    key: "exam",
    title: "Which exam is your next chapter?",
    sub: "Your practice can follow your exam choice.",
    options: ["TCF Canada", "TEF Canada"],
  },
  {
    key: "examDate",
    title: "When is your exam?",
    sub: "Choose a date, or tell us you haven’t booked yet.",
  },
  {
    key: "level",
    title: "Where are you with French?",
    sub: "This is your own estimate, not a validated placement assessment.",
    options: [
      "Just starting · A1–A2",
      "Building confidence · B1",
      "Getting exam-ready · B2+",
    ],
  },
  {
    key: "target",
    title: "What are you working toward?",
    sub: "Your goal gives your practice direction.",
    options: ["NCLC 5", "NCLC 7", "NCLC 9", "Still exploring"],
  },
  {
    key: "daily",
    title: "How much time can you make each day?",
    sub: "A small habit is a great place to start.",
    options: ["15 min", "30 min", "60 min"],
  },
];
export function StudyPlan({ navigation }: any) {
  const cloud = useCloud(),
    auth = useAuth(),
    local = useBonjour();
  const owner = auth.session?.user.id ?? "guest";
  const [answers, setAnswers] = useState<Partial<Plan>>(
      auth.session || local.state.profile ? { ...cloud.plan } : {},
    ),
    [step, setStep] = useState(0),
    [picker, setPicker] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const changed = useRefValue();
  useEffect(() => {
    let active = true;
    void readCache<{ answers: Partial<Plan>; step: number }>(
      owner,
      "planDraft",
    ).then((d) => {
      if (active && d && !changed.current) {
        setAnswers(d.answers);
        setStep(d.step);
      }
    });
    return () => {
      active = false;
    };
  }, [owner]);
  const q = steps[step],
    value = answers[q.key as keyof Plan];
  const update = (v: any) => {
    changed.current = true;
    const next = { ...answers, [q.key]: v };
    setAnswers(next);
    void writeCache(owner, "planDraft", { answers: next, step }).catch(() =>
      setError("Device draft could not be saved."),
    );
  };
  const next = async () => {
    if (step < 5) {
      setStep(step + 1);
      setPicker(false);
      void writeCache(owner, "planDraft", { answers, step: step + 1 });
      return;
    }
    setBusy(true);
    try {
      await cloud.savePlan({
        ...answers,
        name: answers.name?.trim() || "Learner",
      } as Plan);
      await removeCache(owner, "planDraft");
      if (navigation.canGoBack()) navigation.goBack();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page resetKey={step}>
      <T
        style={{
          fontFamily: "Manrope_800ExtraBold",
          fontSize: 30,
          lineHeight: 40,
          letterSpacing: -1,
        }}
      >
        bonjour<T style={{ color: c.dot, fontSize: 30 }}>.</T>
      </T>
      <Button
        secondary
        title="Close and return later"
        onPress={() => {
          local.update((s) => ({ ...s, onboardingDismissed: true }));
          if (navigation.canGoBack()) navigation.goBack();
        }}
      />
      <Bar value={step + 1} total={6} label="Study plan setup" />
      <Eyebrow>A PLAN THAT FEELS LIKE YOU · {step + 1} OF 6</Eyebrow>
      <T heading style={{ fontSize: 31, lineHeight: 42 }}>
        {q.title}
      </T>
      <T>{q.sub}</T>
      {q.key === "name" ? (
        <Input
          accessibilityLabel="Preferred name"
          placeholder="Your first name"
          maxLength={40}
          value={answers.name ?? ""}
          onChangeText={update}
        />
      ) : q.key === "examDate" ? (
        <>
          <Button
            secondary
            selected={typeof value === "string"}
            title={
              typeof value === "string"
                ? new Date(value).toLocaleDateString()
                : "Choose an exam date"
            }
            onPress={() => setPicker(true)}
          />
          {picker && (
            <DateTimePicker
              value={typeof value === "string" ? new Date(value) : new Date()}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(event, date) => {
                if (Platform.OS !== "ios") setPicker(false);
                if (date && event.type !== "dismissed")
                  update(date.toISOString());
              }}
            />
          )}
          {picker && Platform.OS === "ios" && (
            <Button
              title="Use this date"
              onPress={() => {
                if (typeof value !== "string") update(new Date().toISOString());
                setPicker(false);
              }}
            />
          )}
          <Button
            secondary
            selected={value === null}
            title={
              value === null
                ? "Selected · I haven’t booked yet"
                : "I haven’t booked yet"
            }
            onPress={() => {
              update(null);
              setPicker(false);
            }}
          />
        </>
      ) : (
        q.options?.map((o) => (
          <Button
            key={o}
            secondary
            selected={value === o}
            title={`${value === o ? "Selected · " : ""}${o}`}
            onPress={() => update(o)}
          />
        ))
      )}
      <Button
        title={busy ? "Saving…" : step === 5 ? "Save study plan" : "Continue"}
        disabled={
          busy ||
          (q.key === "examDate"
            ? value === undefined
            : q.key !== "name" && !value)
        }
        onPress={() => void next()}
      />
      {step > 0 && (
        <Button
          secondary
          title="Back"
          onPress={() => {
            setStep(step - 1);
            setPicker(false);
          }}
        />
      )}
      <T accessibilityRole="alert">{error}</T>
    </Page>
  );
}
import { useRef } from "react";
function useRefValue() {
  return useRef(false);
}
export function Settings({ navigation }: any) {
  const data = useCloud(),
    local = useBonjour();
  return (
    <Page>
      <T heading>My study plan</T>
      <Card>
        <T style={s.title}>{data.plan.name}</T>
        <T>
          {data.plan.exam} · {data.plan.target}
        </T>
        <T>{data.plan.daily} per day</T>
        <T>
          {data.plan.examDate
            ? new Date(data.plan.examDate).toLocaleDateString()
            : "Exam not booked yet"}
        </T>
        <Button
          title="Edit study plan"
          onPress={() => navigation.navigate("StudyPlan")}
        />
        <Button
          secondary
          title="Account and synchronization"
          onPress={() => navigation.navigate("Account")}
        />
      </Card>
      <Card>
        <Button
          secondary
          title={
            local.state.audio
              ? "Learning audio: On · turn off"
              : "Learning audio: Off · turn on"
          }
          onPress={() => local.update((s) => ({ ...s, audio: !s.audio }))}
        />
        <T style={s.small}>
          French speech uses installed device voices. Offline speech depends on
          downloaded voices.
        </T>
      </Card>
      <Card>
        <T style={s.title}>Your data</T>
        <T>
          Account progress, writing submissions and private uploaded recordings
          use the same Supabase project as the web app. Device drafts and cached
          lessons are isolated per account. Signing out removes private device
          caches. Unsent recordings stay local until explicitly uploaded.
        </T>
        <T>
          Server access is required to start attempts, grade quizzes, upload
          recordings and reconcile timed mocks. Legacy local quiz scores are not
          verified account passes.
        </T>
        <Button
          secondary
          title="Reset guest study plan and samples"
          onPress={() =>
            Alert.alert(
              "Reset guest device data?",
              "Account records and private server submissions are unaffected.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Reset guest data",
                  style: "destructive",
                  onPress: () =>
                    local.update((s) => ({
                      ...s,
                      profile: null,
                      drafts: {},
                      skills: [],
                      onboardingDismissed: false,
                    })),
                },
              ],
            )
          }
        />
      </Card>
      <Card>
        <T style={s.title}>About Bonjour</T>
        <T>A little practice. A big next chapter.</T>
        <Button
          secondary
          title="Privacy policy"
          onPress={() =>
            void Linking.openURL(
              "https://github.com/sideeq12/bonjourapp/blob/main/docs/PRIVACY.md",
            )
          }
        />
        <Button
          secondary
          title="Support"
          onPress={() =>
            void Linking.openURL(
              "https://github.com/sideeq12/bonjourapp/issues",
            )
          }
        />
      </Card>
      <Disclaimer />
    </Page>
  );
}
