import { quizQuestions } from "../content/curriculum.ts";
export type Profile = {
  name: string;
  exam: string;
  examDate: string | null;
  level: string;
  target: string;
  daily: string;
};
export type Attempt = {
  id: string;
  index: number;
  answers: (string | null)[];
  completedAt?: string;
  score?: number;
};
export type ModuleState = {
  lessons: number[];
  best: number | null;
  latest: number | null;
  active: Attempt | null;
  history: Attempt[];
};
export type State = {
  version: 1;
  profile: Profile | null;
  modules: Record<number, ModuleState>;
  drafts: Record<string, string>;
  skills: string[];
  audio: boolean;
};
const moduleState = (): ModuleState => ({
  lessons: [],
  best: null,
  latest: null,
  active: null,
  history: [],
});
export const initialState = (): State => ({
  version: 1,
  profile: null,
  modules: { 1: moduleState(), 2: moduleState() },
  drafts: {},
  skills: [],
  audio: true,
});
export const completed = (m: ModuleState) =>
  m.lessons.length === 3 && (m.best ?? 0) >= 16;
export const unlocked = (s: State, id: number) =>
  id === 1 || (id === 2 && completed(s.modules[1]));
export function study(s: State, id: number, lesson: number): State {
  if (!unlocked(s, id) || ![0, 1, 2].includes(lesson)) return s;
  const m = s.modules[id];
  return {
    ...s,
    modules: {
      ...s.modules,
      [id]: { ...m, lessons: [...new Set([...m.lessons, lesson])] },
    },
  };
}
export function begin(s: State, id: number): State {
  if (!unlocked(s, id) || s.modules[id].lessons.length !== 3) return s;
  const m = s.modules[id];
  return {
    ...s,
    modules: {
      ...s.modules,
      [id]: {
        ...m,
        active: m.active ?? {
          id: Date.now().toString(),
          index: 0,
          answers: Array(20).fill(null),
        },
      },
    },
  };
}
export function check(s: State, id: number, answer: string): State {
  const m = s.modules[id],
    a = m?.active;
  if (
    !unlocked(s, id) ||
    !a ||
    a.answers[a.index] !== null ||
    !quizQuestions(id)[a.index].options.includes(answer)
  )
    return s;
  const answers = [...a.answers];
  answers[a.index] = answer;
  return {
    ...s,
    modules: { ...s.modules, [id]: { ...m, active: { ...a, answers } } },
  };
}
export function advance(s: State, id: number): State {
  const m = s.modules[id],
    a = m.active;
  if (!a || a.answers[a.index] === null) return s;
  if (a.index < 19)
    return {
      ...s,
      modules: {
        ...s.modules,
        [id]: { ...m, active: { ...a, index: a.index + 1 } },
      },
    };
  const score = quizQuestions(id).reduce(
    (n, q, i) => n + Number(q.correct === a.answers[i]),
    0,
  );
  return {
    ...s,
    modules: {
      ...s.modules,
      [id]: {
        ...m,
        active: null,
        best: Math.max(m.best ?? 0, score),
        latest: score,
        history: [
          ...m.history,
          { ...a, score, completedAt: new Date().toISOString() },
        ],
      },
    },
  };
}
export function decode(raw: string | null): State {
  if (!raw) return initialState();
  const s = JSON.parse(raw);
  const invalid = () => {
    throw new Error(
      "Saved progress could not be read. Retry or reset local data.",
    );
  };
  if (!s || s.version !== 1 || !s.modules?.[1] || !s.modules?.[2])
    throw new Error("Saved data has an unsupported format.");
  if (
    typeof s.audio !== "boolean" ||
    !Array.isArray(s.skills) ||
    !s.skills.every((v: unknown) => typeof v === "string") ||
    !s.drafts ||
    typeof s.drafts !== "object" ||
    !Object.values(s.drafts).every((v) => typeof v === "string")
  )
    invalid();
  if (s.profile !== null) {
    const p = s.profile;
    if (
      !p ||
      !["TCF Canada", "TEF Canada"].includes(p.exam) ||
      !["name", "level", "target", "daily"].every(
        (key) => typeof p[key] === "string",
      ) ||
      !(
        p.examDate === null ||
        (typeof p.examDate === "string" &&
          Number.isFinite(Date.parse(p.examDate)))
      )
    )
      invalid();
  }
  const scoreValid = (n: unknown) =>
    n === null ||
    (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 20);
  for (const id of [1, 2]) {
    const m = s.modules[id];
    const questions = quizQuestions(id);
    const validAnswers = (a: unknown): a is (string | null)[] =>
      Array.isArray(a) &&
      a.length === 20 &&
      a.every((v, i) => v === null || questions[i].options.includes(v));
    if (
      !Array.isArray(m.lessons) ||
      !m.lessons.every((x: number) => [0, 1, 2].includes(x)) ||
      new Set(m.lessons).size !== m.lessons.length ||
      !scoreValid(m.best) ||
      !scoreValid(m.latest) ||
      !Array.isArray(m.history)
    )
      invalid();
    if (m.active) {
      const a = m.active;
      if (
        !Number.isInteger(a.index) ||
        a.index < 0 ||
        a.index > 19 ||
        !validAnswers(a.answers) ||
        typeof a.id !== "string"
      )
        invalid();
      if (
        a.answers.some((v: unknown, i: number) =>
          i < a.index ? v === null : i > a.index ? v !== null : false,
        )
      )
        invalid();
    }
    for (const a of m.history) {
      if (
        !validAnswers(a.answers) ||
        a.answers.some((v: unknown) => v === null) ||
        typeof a.id !== "string" ||
        !scoreValid(a.score) ||
        a.score === null ||
        typeof a.completedAt !== "string" ||
        !Number.isFinite(Date.parse(a.completedAt))
      )
        invalid();
    }
  }
  return s;
}
