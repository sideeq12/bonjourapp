import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Plan } from "./cloud/models";
export type LocalState = {
  version: 2;
  profile: Plan | null;
  onboardingDismissed: boolean;
  drafts: Record<string, string>;
  skills: string[];
  audio: boolean;
};
const initial = (): LocalState => ({
  version: 2,
  profile: null,
  onboardingDismissed: false,
  drafts: {},
  skills: [],
  audio: true,
});
export const defaultPlan: Plan = {
  name: "Learner",
  exam: "TCF Canada",
  examDate: null,
  level: "",
  target: "Still exploring",
  daily: "15 min",
};
const Context = createContext<{
  state: LocalState;
  update: (fn: (s: LocalState) => LocalState) => void;
  ready: boolean;
  error: string | null;
  retry: () => void;
}>(null as any);
export const useBonjour = () => useContext(Context);
export function Provider({ children }: React.PropsWithChildren) {
  const [state, set] = useState(initial),
    [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null);
  const current = useRef(state),
    queue = useRef(Promise.resolve());
  const save = (next: LocalState) => {
    current.current = next;
    set(next);
    const value = JSON.stringify(next);
    queue.current = queue.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem("bonjour.guest.v2", value));
    void queue.current
      .then(() => setError(null))
      .catch(() =>
        setError(
          "Device storage could not save your work. Retry when space is available.",
        ),
      );
  };
  useEffect(() => {
    let live = true;
    void (async () => {
      let next = initial();
      try {
        const raw = await AsyncStorage.getItem("bonjour.guest.v2");
        if (raw) next = { ...next, ...JSON.parse(raw) };
        else {
          const legacy = JSON.parse(
            (await AsyncStorage.getItem("bonjour.device.v1")) ?? "null",
          );
          if (legacy) {
            next = {
              ...next,
              profile: legacy.profile
                ? {
                    ...legacy.profile,
                    daily: legacy.profile.daily?.replace(" minutes", " min"),
                  }
                : null,
              audio: legacy.audio ?? true,
              drafts: legacy.drafts ?? {},
              skills: legacy.skills ?? [],
            };
          }
        }
        if (live) {
          current.current = next;
          set(next);
          setReady(true);
        }
      } catch {
        if (live) {
          setError(
            "Guest study plan could not be read. Account data is unaffected.",
          );
          setReady(true);
        }
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return (
    <Context.Provider
      value={{
        state,
        ready,
        error,
        update: (fn) => save(fn(current.current)),
        retry: () => save(current.current),
      }}
    >
      {children}
    </Context.Provider>
  );
}
