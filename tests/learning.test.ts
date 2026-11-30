import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  study,
  begin,
  check,
  advance,
  unlocked,
  completed,
  decode,
} from "../src/domain/learning.ts";
import { quizQuestions } from "../src/content/curriculum.ts";
function ready() {
  let s = initialState();
  for (let i = 0; i < 3; i++) s = study(s, 1, i);
  return s;
}
function attempt(
  s: ReturnType<typeof initialState>,
  id: number,
  correct: number,
) {
  s = begin(s, id);
  for (let i = 0; i < 20; i++) {
    const q = quizQuestions(id)[i];
    s = check(
      s,
      id,
      i < correct ? q.correct : q.options.find((x) => x !== q.correct)!,
    );
    s = advance(s, id);
  }
  return s;
}
test("both original quizzes have twenty questions with four distinct choices", () => {
  for (const id of [1, 2]) {
    const qs = quizQuestions(id);
    assert.equal(qs.length, 20);
    for (const q of qs) {
      assert.equal(new Set(q.options).size, 4);
      assert(q.options.includes(q.correct));
      assert(q.explanation.length > 0);
    }
  }
});
test("prerequisites guard lessons and quizzes; all lessons required", () => {
  let s = initialState();
  assert.equal(unlocked(s, 2), false);
  assert.equal(study(s, 2, 0), s);
  assert.equal(begin(s, 2), s);
  assert.equal(begin(s, 1), s);
  s.modules[1].best = 20;
  assert.equal(unlocked(s, 2), false);
});
test("15 fails, 16 passes and immediately unlocks module two", () => {
  let s = attempt(ready(), 1, 15);
  assert.equal(s.modules[1].latest, 15);
  assert(!unlocked(s, 2));
  s = attempt(s, 1, 16);
  assert.equal(s.modules[1].best, 16);
  assert(completed(s.modules[1]));
  assert(unlocked(s, 2));
});
test("lower retries preserve best, both modules remain independent", () => {
  let s = attempt(ready(), 1, 20);
  s = attempt(s, 1, 8);
  assert.equal(s.modules[1].best, 20);
  assert.equal(s.modules[1].latest, 8);
  for (let i = 0; i < 3; i++) s = study(s, 2, i);
  s = attempt(s, 2, 17);
  assert.equal(s.modules[2].best, 17);
  assert.equal(s.modules[1].best, 20);
  assert.equal(s.modules[1].history.length, 2);
});
test("checked answers are immutable and a saved quiz resumes on the same question", () => {
  let s = begin(ready(), 1);
  const q = quizQuestions(1)[0];
  s = check(s, 1, q.correct);
  assert.equal(
    check(
      s,
      1,
      q.options.find((x) => x !== q.correct)!,
    ),
    s,
  );
  s = decode(JSON.stringify(s));
  assert.equal(s.modules[1].active!.index, 0);
  assert.equal(s.modules[1].active!.answers[0], q.correct);
  s = advance(s, 1);
  assert.equal(s.modules[1].active!.index, 1);
  assert.equal(advance(s, 1), s);
});
test("persistence roundtrip retains profile, drafts, history, and settings", () => {
  let s = attempt(ready(), 1, 18);
  s.profile = {
    name: "Sam",
    exam: "TCF Canada",
    examDate: null,
    level: "B1",
    target: "NCLC 7",
    daily: "15 minutes",
  };
  s.drafts = { "TCF Canada": "Bonjour mon ami" };
  s.audio = false;
  assert.deepEqual(decode(JSON.stringify(s)), s);
  assert.deepEqual(decode(null), initialState());
  assert.throws(() => decode("{bad"));
  assert.throws(() => decode('{"version":2}'));
});
import { createDeviceStore } from "../src/domain/deviceStore.ts";
test("storage serializes writes and survives a new store instance", async () => {
  const data = new Map<string, string>();
  const adapter = {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      await new Promise((r) => setTimeout(r, 2));
      data.set(key, value);
    },
  };
  const store = createDeviceStore(adapter);
  let s = ready();
  const first = store.persist(s);
  s = attempt(s, 1, 19);
  const second = store.persist(s);
  await Promise.all([first, second]);
  assert.deepEqual(await createDeviceStore(adapter).load(), s);
});
test("storage reports write failures and later retries recover", async () => {
  let fail = true;
  let raw: string | null = null;
  const store = createDeviceStore({
    getItem: async () => raw,
    setItem: async (_, value) => {
      if (fail) throw new Error("disk full");
      raw = value;
    },
  });
  await assert.rejects(store.persist(ready()));
  fail = false;
  await store.persist(ready());
  assert.deepEqual(await store.load(), ready());
});

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
test("native quiz questions and explanations match the original web curriculum exactly", () => {
  const source = readFileSync(
    new URL("../assets/source-modules.js", import.meta.url),
    "utf8",
  );
  const context = { localStorage: { getItem: () => null } };
  for (const id of [1, 2]) {
    const original = runInNewContext(
      source + `;JSON.stringify(quizQuestions(${id}));`,
      { localStorage: { getItem: () => null } },
    );
    assert.deepEqual(quizQuestions(id), JSON.parse(original));
  }
});

test("corrupt saved scores, profiles, and quiz answers are rejected for explicit recovery", () => {
  const score = initialState();
  score.modules[1].best = 99;
  assert.throws(() => decode(JSON.stringify(score)));
  const answers = begin(ready(), 1);
  answers.modules[1].active!.answers[0] = "not a quiz option";
  assert.throws(() => decode(JSON.stringify(answers)));
  const profile = { ...initialState(), profile: {} };
  assert.throws(() => decode(JSON.stringify(profile)));
});
