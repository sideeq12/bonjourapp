import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { Alert } from "react-native";
import { initialState, type State } from "./domain/learning";
import { load, persist } from "./services/storage";
const Context = createContext<{
  state: State;
  update: (fn: (s: State) => State) => void;
  ready: boolean;
  error: string | null;
  retry: () => void;
  recover: () => void;
}>(null as any);
export const useBonjour = () => useContext(Context);
export function Provider({ children }: any) {
  const [state, setState] = useState(initialState),
    [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null);
  const current = useRef(state);
  const retry = () => {
    load()
      .then((s) => {
        current.current = s;
        setState(s);
        setError(null);
        setReady(true);
      })
      .catch((e) => setError(String(e)));
  };
  useEffect(retry, []);
  const update = (fn: (s: State) => State) => {
    const next = fn(current.current);
    current.current = next;
    setState(next);
    persist(next)
      .then(() => setError(null))
      .catch(() => {
        setError(
          "Progress could not be saved. Free device storage and try again.",
        );
        Alert.alert(
          "Progress is not saved",
          "Keep the app open and retry saving from the notice.",
        );
      });
  };
  return (
    <Context.Provider
      value={{
        state,
        update,
        ready,
        error,
        recover: () =>
          Alert.alert(
            "Reset unreadable local data?",
            "This permanently removes the saved study plan, drafts, and progress on this device.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Reset data",
                style: "destructive",
                onPress: () => {
                  const next = initialState();
                  persist(next)
                    .then(() => {
                      current.current = next;
                      setState(next);
                      setError(null);
                      setReady(true);
                    })
                    .catch(() =>
                      setError(
                        "Could not reset local storage. Free device storage and retry.",
                      ),
                    );
                },
              },
            ],
          ),
        retry: () => {
          if (ready) update((s) => ({ ...s }));
          else retry();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
