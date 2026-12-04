import { test } from "node:test";
import assert from "node:assert/strict";
import { MockEngine, type MockDraft } from "../src/cloud/mockEngine.ts";
import {
  ServerClock,
  mockPayload,
  moduleUnlocked,
  validSelections,
  planFields,
  wordCount,
} from "../src/cloud/rules.ts";
import {
  changeIdentity,
  invalidateIdentity,
  accountScope,
} from "../src/cloud/scope.ts";
import { credentialChunks } from "../src/auth/credentialCodec.ts";
import type {
  MockAttempt,
  MockResponse,
  QuizItem,
} from "../src/cloud/models.ts";
const now = "2026-12-03T12:00:00.000Z";
function attempt(patch: Partial<MockAttempt> = {}): MockAttempt {
  return {
    id: "attempt",
    paper_id: "tef-01",
    exam: "TEF Canada",
    stage: "reading",
    started_at: now,
    completed_at: null,
    deadline: "2026-12-03T13:00:00Z",
    revision: 0,
    reading_items: [
      {
        id: "q1",
        title: "Notice",
        passage: "Bonjour.",
        prompt: "Question?",
        choices: [
          { id: "a", text: "A" },
          { id: "b", text: "B" },
          { id: "c", text: "C" },
          { id: "d", text: "D" },
        ],
      },
    ],
    writing_tasks: [
      {
        id: "tef-section-a",
        title: "A",
        prompt: "Continuez.",
        min_words: 80,
        max_words: null,
      },
      {
        id: "tef-section-b",
        title: "B",
        prompt: "Argumentez.",
        min_words: 200,
        max_words: null,
      },
    ],
    reading_answers: {},
    writing_answers: {},
    flags: [],
    reading_score: null,
    reading_review: null,
    writing_summary: null,
    ...patch,
  };
}
function response(a: MockAttempt): MockResponse {
  return { attempt: structuredClone(a), server_now: now };
}
function disk() {
  const rows = new Map<string, MockDraft>();
  return {
    rows,
    read: async (id: string) => structuredClone(rows.get(id) ?? null),
    write: async (id: string, d: MockDraft) => {
      rows.set(id, structuredClone(d));
    },
  };
}
test("prerequisites use persisted passes, never a displayed score", () => {
  const prerequisites = [{ module_id: "m2", prerequisite_id: "m1" }];
  assert(!moduleUnlocked("m1", null, [], []));
  assert(moduleUnlocked("m1", "u", prerequisites, []));
  assert(
    !moduleUnlocked("m2", "u", prerequisites, [
      {
        module_id: "m1",
        best_score: 20,
        passed_at: null,
        last_attempt_id: "a",
      },
    ]),
  );
  assert(
    moduleUnlocked("m2", "u", prerequisites, [
      { module_id: "m1", best_score: 16, passed_at: now, last_attempt_id: "a" },
    ]),
  );
});
test("module quiz uses question_id and opaque options; invalid/duplicate drafts rejected", () => {
  const items = [
    { question_id: "q1", choices: [{ id: "opaque-a", text: "Oui" }] },
  ] as QuizItem[];
  assert.deepEqual(
    validSelections(items, [
      { question_id: "q1", option_id: "opaque-a" },
      { question_id: "q1", option_id: "opaque-a" },
      { question_id: "foreign", option_id: "opaque-a" },
    ]),
    [{ question_id: "q1", option_id: "opaque-a" }],
  );
});
test("plan synchronization includes only the six permitted fields and explicit null date", () => {
  assert.deepEqual(
    planFields({ name: "Léa", examDate: null, admin: true } as any),
    { name: "Léa", examDate: null },
  );
});
test("French whitespace word count preserves punctuation and accents", () => {
  assert.equal(wordCount("  À bientôt !\nÇa va ?  "), 6);
  assert.equal(wordCount(""), 0);
});
test("server clock ignores wall-clock edits, advances on monotonic elapsed time", () => {
  let monotonic = 10;
  const clock = new ServerClock(() => monotonic);
  clock.sync(now);
  assert.equal(clock.remaining("2026-12-03T12:01:00Z"), 60);
  const original = Date.now;
  Date.now = () => 0;
  try {
    monotonic += 31000;
    assert.equal(clock.remaining("2026-12-03T12:01:00Z"), 29);
  } finally {
    Date.now = original;
  }
  monotonic += 30000;
  assert.equal(clock.remaining("2026-12-03T12:01:00Z"), 0);
  clock.invalidate();
  assert(!clock.ready);
});
test("TEF payload never resubmits locked Section A while B is editable", () => {
  const a = attempt({ stage: "writing_b", revision: 4 });
  assert.deepEqual(
    mockPayload(a, {}, { "tef-section-a": "old", "tef-section-b": "new" }, []),
    { stage: "writing_b", revision: 4, writing: { "tef-section-b": "new" } },
  );
});
test("TCF writing payload keeps every task in the shared hour", () => {
  const a = attempt({
    stage: "writing",
    writing_tasks: [
      { id: "tcf-task-1" },
      { id: "tcf-task-2" },
      { id: "tcf-task-3" },
    ] as any,
  });
  assert.deepEqual(
    (mockPayload(a, {}, { "tcf-task-1": "one" }, []) as any).writing,
    { "tcf-task-1": "one", "tcf-task-2": "", "tcf-task-3": "" },
  );
});
test("credential chunks roundtrip Unicode without exceeding keychain item byte limit", () => {
  const text = "é😀Bonjour".repeat(900);
  const chunks = credentialChunks(text);
  assert.equal(chunks.join(""), text);
  for (const chunk of chunks) assert(Buffer.byteLength(chunk, "utf8") <= 1500);
});
test("account switch and sign-out invalidate all previous operations", () => {
  changeIdentity("alice", "a");
  const alice = accountScope();
  changeIdentity("alice", "refreshed");
  alice.assert();
  changeIdentity("bob", "b");
  assert.throws(alice.assert);
  const bob = accountScope();
  invalidateIdentity();
  assert.throws(bob.assert);
  assert.throws(accountScope);
});
test("mock initial snapshot order is preserved without reshuffling", async () => {
  const a = attempt();
  const engine = new MockEngine(async () => response(a), disk());
  await engine.run("start");
  assert.deepEqual(engine.state.attempt?.reading_items, a.reading_items);
  engine.dispose();
});
test("edits made while a save is in flight survive the response", async () => {
  let finish!: (r: MockResponse) => void;
  const a = attempt();
  const engine = new MockEngine(
    async (action) =>
      action === "save"
        ? new Promise((r) => {
            finish = r;
          })
        : response(a),
    disk(),
  );
  await engine.run("start");
  engine.choose("q1", "a");
  const save = engine.save();
  await new Promise<void>((resolve) => setImmediate(resolve));
  engine.choose("q1", "b");
  finish(response(attempt({ revision: 1, reading_answers: { q1: "a" } })));
  await save;
  assert.equal(engine.state.reading.q1, "b");
  assert(engine.state.dirty);
  assert.equal(engine.state.attempt?.revision, 1);
  engine.dispose();
});
test("polling cannot overwrite dirty editors or silently adopt another device revision", async () => {
  let a = attempt({ stage: "writing_b" });
  const storage = disk();
  const engine = new MockEngine(async () => response(a), storage);
  await engine.run("read");
  engine.write("tef-section-b", "Device draft");
  a = attempt({
    stage: "writing_b",
    revision: 3,
    writing_answers: { "tef-section-b": "Other device" },
  });
  await engine.run("read");
  assert.equal(engine.state.writing["tef-section-b"], "Device draft");
  assert(engine.state.needsReload);
  assert.match(engine.state.error ?? "", /another device/i);
  assert(!engine.canEdit());
  assert(engine.state.recovery.length);
  assert(storage.rows.get(a.id)?.needsReload);
  engine.dispose();
});
test("late stage transition preserves unsynced text separately from submitted result", async () => {
  let a = attempt({ stage: "writing_a" });
  const engine = new MockEngine(async () => response(a), disk());
  await engine.run("read");
  engine.write("tef-section-a", "Unsent writing");
  a = attempt({
    stage: "writing_b",
    deadline: "2026-12-03T12:35:00Z",
    revision: 1,
    writing_answers: {},
  });
  await engine.run("read");
  assert.equal(engine.state.attempt?.stage, "writing_b");
  assert.equal(engine.state.writing["tef-section-a"], undefined);
  assert.equal(
    engine.state.recovery[0].writing["tef-section-a"],
    "Unsent writing",
  );
  assert(!engine.write("tef-section-a", "late"));
  engine.dispose();
});
test("zero deadline prevents edits before server reconciliation", async () => {
  let mono = 0;
  const engine = new MockEngine(
    async () => response(attempt({ deadline: "2026-12-03T12:00:03Z" })),
    disk(),
    () => {},
    () => mono,
  );
  await engine.run("read");
  mono = 4000;
  assert(!engine.choose("q1", "a"));
  assert.deepEqual(engine.state.reading, {});
  engine.dispose();
});
test("mock saves are serialized and use the latest returned revision", async () => {
  let a = attempt();
  const revisions: number[] = [];
  const engine = new MockEngine(async (action, _, __, payload: any) => {
    if (action === "save") {
      revisions.push(payload.revision);
      await new Promise((r) => setTimeout(r, 5));
      a = { ...a, revision: a.revision + 1, reading_answers: payload.reading };
    }
    return response(a);
  }, disk());
  await engine.run("start");
  engine.choose("q1", "a");
  await Promise.all([engine.run("save"), engine.run("save")]);
  assert.deepEqual(revisions, [0, 1]);
  engine.dispose();
});
test("dirty attempt resumes on the same server revision and remains unsynced", async () => {
  const storage = disk();
  storage.rows.set("attempt", {
    stage: "reading",
    revision: 0,
    reading: { q1: "b" },
    writing: {},
    flags: ["q1"],
    dirty: true,
    recovery: [],
  });
  const engine = new MockEngine(async () => response(attempt()), storage);
  await engine.run("read", { id: "attempt", restore: true });
  assert.equal(engine.state.reading.q1, "b");
  assert(engine.state.dirty);
  assert.deepEqual(engine.state.flags, ["q1"]);
  engine.dispose();
});
test("stale account requests cannot change the next account state", async () => {
  let valid = true;
  let finish!: (r: MockResponse) => void;
  const engine = new MockEngine(
    async () =>
      new Promise((r) => {
        finish = r;
      }),
    disk(),
    () => {
      if (!valid) throw Error("Account changed");
    },
  );
  const pending = engine.run("read");
  await new Promise<void>((resolve) => setImmediate(resolve));
  valid = false;
  finish(response(attempt()));
  await assert.rejects(pending);
  assert.equal(engine.state.attempt, null);
  engine.dispose();
});

import { callbackParameters, onceAsync } from "../src/auth/callback.ts";
test("native recovery callback combines query context with fragment credentials", () => {
  const p = callbackParameters(
    "com.bonjour.learning://auth/callback?type=recovery#access_token=access&refresh_token=refresh",
  );
  assert.equal(p?.get("type"), "recovery");
  assert.equal(p?.get("access_token"), "access");
  assert.equal(
    callbackParameters("https://bonjours.netlify.app/?code=x"),
    null,
  );
  assert.throws(() => callbackParameters("not a url"));
});
test("duplicate cold/warm OAuth callbacks await one completion", async () => {
  let count = 0;
  const complete = onceAsync(async () => {
    count++;
    await new Promise((r) => setTimeout(r, 5));
    return "done";
  });
  assert.deepEqual(await Promise.all([complete("same"), complete("same")]), [
    "done",
    "done",
  ]);
  assert.equal(count, 1);
});
