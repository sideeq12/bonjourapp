import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useAuth } from "../auth/AuthProvider";
import { useBonjour, defaultPlan } from "../state";
import * as repo from "./repository";
import { readCache, writeCache } from "./cache";
import { message } from "./client";
import type { Plan, Module, Prerequisite } from "./models";
const empty: repo.Dashboard = {
  progress: [],
  studied: [],
  attempts: [],
  submissions: [],
  quizCount: 0,
};
type Data = {
  modules: Module[];
  prerequisites: Prerequisite[];
  dashboard: repo.Dashboard;
  plan: Plan;
  hasAccountPlan: boolean;
  loading: boolean;
  offline: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  savePlan: (p: Plan) => Promise<void>;
  mark: (lesson: string, module: string) => Promise<boolean>;
};
const Context = createContext<Data>(null as any);
export const useCloud = () => useContext(Context);
export function CloudProvider({ children }: React.PropsWithChildren) {
  const { session } = useAuth(),
    { state, update } = useBonjour();
  const id = session?.user.id ?? null;
  const [modules, setModules] = useState<Module[]>([]),
    [prerequisites, setPrerequisites] = useState<Prerequisite[]>([]),
    [dashboard, setDashboard] = useState(empty),
    [dataOwner, setOwner] = useState<string | null>(null),
    [accountPlan, setPlan] = useState<Partial<Plan> | null>(null),
    [loading, setLoading] = useState(true),
    [offline, setOffline] = useState(false),
    [error, setError] = useState<string | null>(null);
  const generation = useRef(0),
    refreshing = useRef<Promise<void> | null>(null);
  const refresh = useCallback(async () => {
    const epoch = generation.current;
    const task = (refreshing.current ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        if (epoch !== generation.current) return;
        setLoading(true);
        try {
          const cat = await repo.catalogue();
          if (epoch !== generation.current) return;
          setModules(cat.modules);
          setPrerequisites(cat.prerequisites);
          setOffline(cat.offline);
          if (id) {
            await repo.syncPending();
            const [d, p] = await Promise.all([
              repo.dashboard(),
              repo.loadPlan(),
            ]);
            if (epoch !== generation.current) return;
            setDashboard(d);
            setPlan(p);
            if (p) await writeCache(id, "plan", p);
          }
          setError(null);
        } catch (e) {
          if (epoch === generation.current) {
            setError(message(e));
            setOffline(/network|fetch|abort|timeout/i.test(message(e)));
          }
        } finally {
          if (epoch === generation.current) setLoading(false);
        }
      });
    refreshing.current = task;
    await task;
    if (refreshing.current === task) refreshing.current = null;
  }, [id]);
  useEffect(() => {
    generation.current++;
    const epoch = generation.current;
    setOwner(id);
    setDashboard(empty);
    setPlan(null);
    setError(null);
    void (async () => {
      if (id) {
        const [d, p] = await Promise.all([
          readCache<repo.Dashboard>(id, "dashboard"),
          readCache<Partial<Plan>>(id, "plan"),
        ]);
        if (epoch !== generation.current) return;
        if (d) setDashboard(d);
        if (p) setPlan(p);
      }
      if (epoch === generation.current) await refresh();
    })().catch((e) => {
      if (epoch === generation.current) setError(message(e));
    });
  }, [id, refresh]);
  useEffect(() => {
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") void refresh();
    });
    let online: boolean | null = null;
    const net = NetInfo.addEventListener((s) => {
      const next = s.isConnected !== false && s.isInternetReachable !== false;
      setOffline(!next);
      if (next && online === false) void refresh();
      online = next;
    });
    return () => {
      app.remove();
      net();
    };
  }, [refresh]);
  const plan = {
    ...defaultPlan,
    ...(id
      ? ((dataOwner === id ? accountPlan : null) ?? {
          name: session?.user.user_metadata?.display_name ?? "Learner",
        })
      : (state.profile ?? {})),
  };
  const savePlan = async (p: Plan) => {
    const epoch = generation.current;
    if (id) {
      await repo.savePlan(p);
      if (epoch !== generation.current)
        throw Error("Account changed. Reopen your study plan.");
      setPlan(p);
    } else update((s) => ({ ...s, profile: p, onboardingDismissed: true }));
  };
  const mark = async (lesson: string, module: string) => {
    const epoch = generation.current;
    const pending = await repo.markLesson(lesson, module);
    if (epoch !== generation.current)
      throw Error("Account changed. Reopen the lesson.");
    setDashboard((d) => ({
      ...d,
      studied: [
        ...d.studied.filter((x) => x.lesson_id !== lesson),
        { lesson_id: lesson, bj_lessons: { module_id: module }, pending },
      ],
    }));
    return pending;
  };
  return (
    <Context.Provider
      value={{
        modules,
        prerequisites,
        dashboard: dataOwner === id ? dashboard : empty,
        plan,
        hasAccountPlan: dataOwner === id && !!accountPlan,
        loading,
        offline,
        error,
        refresh,
        savePlan,
        mark,
      }}
    >
      {children}
    </Context.Provider>
  );
}
