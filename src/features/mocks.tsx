import React, {
  useState,
  useMemo,
  useEffect,
  useSyncExternalStore,
  useRef,
} from "react";
import { View, Alert, AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Page, T, Card, Button, Eyebrow, c, s } from "../ui/theme";
import { Input, Disclosure, Disclaimer } from "./common";
import { useAuth } from "../auth/AuthProvider";
import { accountScope } from "../cloud/scope";
import { readCache, writeCache } from "../cloud/cache";
import { mockCatalogue, mockAction } from "../cloud/repository";
import { MockEngine, type MockDraft } from "../cloud/mockEngine";
import { editableTaskIds, wordCount, isTimed } from "../cloud/rules";
import { message } from "../cloud/client";
import type { MockPaper, MockAttempt } from "../cloud/models";
export function Exams({ navigation }: any) {
  const { session } = useAuth();
  const [papers, setPapers] = useState<MockPaper[]>([]),
    [history, setHistory] = useState<MockAttempt[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = () => {
    if (!session) return;
    setBusy(true);
    mockCatalogue()
      .then(({ papers, history }) => {
        setPapers(papers);
        setHistory(history);
        setError("");
      })
      .catch((e) => setError(message(e)))
      .finally(() => setBusy(false));
  };
  useEffect(load, [session?.user.id]);
  return (
    <Page>
      <Eyebrow>YOUR EXAM REHEARSAL</Eyebrow>
      <T heading>Make room for your best French.</T>
      <T>
        Full-length reading and writing practice, one focused section at a time.
        Listening and speaking mocks are not included.
      </T>
      {error && (
        <Card style={{ backgroundColor: c.wrong }}>
          <T accessibilityRole="alert">{error}</T>
        </Card>
      )}
      {!session ? (
        <Card>
          <T>Sign in to take a timed mock and save your attempts.</T>
          <Button
            title="Sign in"
            onPress={() => navigation.navigate("Account")}
          />
        </Card>
      ) : (
        <>
          {!papers.length && (
            <Button
              title={busy ? "Loading mocks…" : "Retry loading mocks"}
              disabled={busy}
              onPress={load}
            />
          )}
          {papers.map((p) => {
            const active = history.find(
              (h) => h.paper_id === p.id && h.stage !== "completed",
            );
            return (
              <Card key={p.id}>
                <Eyebrow>MOCK 01 · ORIGINAL PRACTICE</Eyebrow>
                <T style={s.title}>{p.exam}</T>
                <T>Reading: {p.reading_count} questions · 60 min</T>
                <T>
                  {p.exam === "TCF Canada"
                    ? "Writing: 3 tasks · shared 60 min · 60–120, 120–150, 120–180 words"
                    : "Writing: Section A · 25 min · 80+ words; Section B · 35 min · 200+ words"}
                </T>
                <T style={s.small}>
                  You can take an untimed break between reading and writing.
                  Retakes repeat Mock 01.
                </T>
                <Button
                  title={active ? "Resume mock" : "Start mock"}
                  onPress={() =>
                    navigation.navigate("Mock", {
                      paper: p.id,
                      attempt: active?.id,
                    })
                  }
                />
              </Card>
            );
          })}
          <Card>
            <T style={s.title}>Before you begin</T>
            <T>
              Choose a quiet place and a reliable internet connection.
              Server-controlled timers continue while the app is closed. Save
              status shows whether work has reached your account.
            </T>
            <T>
              These original draft papers await teacher review. Reading shows a
              raw practice score; writing is saved, unassessed. No official
              score or NCLC/CEFR estimate is inferred.
            </T>
          </Card>
          <T style={s.title}>Your attempts</T>
          <Button
            secondary
            title="Refresh history"
            disabled={busy}
            onPress={load}
          />
          {history.map((h) => (
            <Card key={h.id}>
              <T style={s.title}>{h.exam} · Mock 01</T>
              <T>
                {new Date(h.started_at).toLocaleString()} ·{" "}
                {h.stage === "completed"
                  ? `Completed · Reading ${h.reading_score}/${h.exam === "TCF Canada" ? 39 : 40}`
                  : h.stage === "writing_ready"
                    ? "Ready for writing"
                    : "In progress"}
              </T>
              <Button
                secondary
                title={
                  h.stage === "completed" ? "Review result" : "Resume attempt"
                }
                onPress={() => navigation.navigate("Mock", { attempt: h.id })}
              />
            </Card>
          ))}
        </>
      )}
      <Disclaimer />
    </Page>
  );
}
async function shareWriting(a: MockAttempt) {
  const text = [
    `${a.exam} — Bonjour Mock 01`,
    "Writing responses · unassessed",
    ...a.writing_tasks.flatMap((t) => [
      "",
      t.title,
      t.prompt,
      ...(t.documents ?? []).map((d) => d.title + "\n" + d.text),
      "",
      a.writing_answers[t.id] ?? "(No response)",
    ]),
  ].join("\n");
  const file = new File(Paths.cache, `bonjour-${a.paper_id}-writing.txt`);
  file.write(text);
  if (!(await Sharing.isAvailableAsync()))
    throw Error("Native sharing is unavailable on this device.");
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/plain",
    UTI: "public.plain-text",
    dialogTitle: "Share writing responses",
  });
}
export function MockScreen({ route }: any) {
  const { session } = useAuth();
  const owner = session!.user.id;
  const engine = useMemo(() => {
    const scope = accountScope();
    return new MockEngine(
      mockAction,
      {
        read: (id) => readCache<MockDraft>(owner, "mock." + id),
        write: (id, d) => {
          scope.assert();
          return writeCache(owner, "mock." + id, d);
        },
      },
      scope.assert,
    );
  }, [owner, route.params.attempt, route.params.paper]);
  const state = useSyncExternalStore(engine.subscribe, engine.snapshot),
    [index, setIndex] = useState(0),
    [taskIndex, setTask] = useState(0),
    [tick, setTick] = useState(0),
    [busy, setBusy] = useState(false);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);
  const run = (action: string) => {
    setBusy(true);
    void engine
      .run(action)
      .catch(() => {})
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    let live = true;
    void engine
      .run(route.params.attempt ? "read" : "start", {
        id: route.params.attempt,
        paper: route.params.paper,
        restore: true,
      })
      .catch(() => {});
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void engine
          .run("read")
          .then(() => engine.save())
          .catch(() => {});
      } else {
        engine.freeze();
      }
    });
    let connected: boolean | null = null;
    const net = NetInfo.addEventListener((s) => {
      const online = s.isConnected !== false && s.isInternetReachable !== false;
      if (online && connected === false)
        void engine
          .run("read")
          .then(() => engine.save())
          .catch(() => {});
      connected = online;
    });
    interval.current = setInterval(() => {
      if (!live) return;
      setTick((n) => n + 1);
      const a = engine.state.attempt;
      if (a && a.stage !== "completed" && a.stage !== "writing_ready")
        void engine.reconcile().catch(() => {});
    }, 15000);
    const timer = setInterval(() => live && setTick((n) => n + 1), 1000);
    return () => {
      live = false;
      app.remove();
      net();
      if (interval.current) clearInterval(interval.current);
      clearInterval(timer);
      engine.dispose();
    };
  }, [engine]);
  useEffect(() => {
    if (!state.dirty || state.needsReload || !state.attempt) return;
    const timer = setTimeout(() => void engine.save().catch(() => {}), 500);
    return () => clearTimeout(timer);
  }, [
    engine,
    state.edits,
    state.dirty,
    state.needsReload,
    state.attempt?.revision,
  ]);
  useEffect(() => {
    setIndex(0);
    setTask(state.attempt?.stage === "writing_b" ? 1 : 0);
  }, [state.attempt?.stage]);
  const a = state.attempt,
    remaining = a ? engine.clock.remaining(a.deadline) : null;
  const editable = engine.canEdit();
  useEffect(() => {
    if (a && isTimed(a.stage) && remaining === 0 && !busy) {
      const timer = setTimeout(
        () => void engine.run("read").catch(() => {}),
        1500,
      );
      return () => clearTimeout(timer);
    }
  }, [a?.stage, remaining, busy]);
  if (!a)
    return (
      <Page>
        <T heading>Opening your mock…</T>
        <T accessibilityRole="alert">{state.error}</T>
        <Button
          title="Retry"
          onPress={() =>
            void engine
              .run(route.params.attempt ? "read" : "start", {
                id: route.params.attempt,
                paper: route.params.paper,
                restore: true,
              })
              .catch(() => {})
          }
        />
      </Page>
    );
  const action =
    a.stage === "reading"
      ? "finish_reading"
      : a.stage === "writing_a"
        ? "finish_writing_a"
        : "finish_writing";
  const q = a.reading_items[index];
  const task =
    a.writing_tasks[
      a.stage === "writing_b" ? 1 : a.stage === "writing_a" ? 0 : taskIndex
    ];
  const reading = a.stage === "reading";
  const confirm = () => {
    const count = reading
      ? a.reading_items.length - Object.keys(state.reading).length
      : editableTaskIds(a).filter((id) => !state.writing[id]?.trim()).length;
    Alert.alert(
      reading
        ? "Finish reading?"
        : a.stage === "writing_a"
          ? "Finish Section A?"
          : "Finish this mock?",
      reading
        ? `${count} unanswered and ${state.flags.length} flagged. Unanswered questions score zero. Reading answers will be locked.`
        : `${count} empty responses. This section cannot be edited after submission. Writing remains unassessed.`,
      [
        { text: "Keep working", style: "cancel" },
        { text: "Submit section", onPress: () => run(action) },
      ],
    );
  };
  return (
    <Page resetKey={a.stage + "-" + (reading ? index : taskIndex)}>
      <Eyebrow>{a.exam.toUpperCase()} · MOCK 01</Eyebrow>
      {a.stage !== "completed" && (
        <Card
          style={{
            backgroundColor:
              remaining !== null && remaining <= 300 ? c.timerUrgent : c.timer,
          }}
        >
          <T
            accessibilityRole="timer"
            accessibilityLabel="Time remaining"
            style={{
              ...s.title,
              color:
                remaining !== null && remaining <= 300
                  ? c.timerUrgentText
                  : c.timerText,
            }}
          >
            {a.stage === "writing_ready"
              ? "Writing ready · Timer not started"
              : remaining === null
                ? "Reconnecting…"
                : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`}
          </T>
          <T style={s.small} accessibilityLiveRegion="polite">
            {state.status === "offline"
              ? "Offline · Device copy only"
              : state.dirty
                ? "Changes saved on this device; synchronization pending."
                : state.status === "loading"
                  ? "Checking server state…"
                  : "Saved to your account."}{" "}
            Timers do not pause when you leave.
          </T>
        </Card>
      )}
      {state.error && (
        <Card style={{ backgroundColor: c.wrong }}>
          <T accessibilityRole="alert">{state.error}</T>
          <Button
            title={
              state.needsReload
                ? "Preserve device copy & reload server state"
                : "Retry synchronization"
            }
            onPress={() => {
              void (
                state.needsReload ? engine.reload() : engine.reconcile()
              ).catch(() => {});
            }}
          />
        </Card>
      )}
      {state.recovery.map((r, i) => (
        <Card key={i} style={{ backgroundColor: c.wrong }}>
          <Disclosure title="unsynced recovery copy · not submitted">
            <T>{r.reason}</T>
            {Object.entries(r.writing).map(([id, text]) => (
              <View key={id}>
                <T style={s.title}>{id}</T>
                <T selectable>{text}</T>
              </View>
            ))}
            {Object.entries(r.reading).map(([id, value]) => (
              <T key={id}>
                {id}: {value}
              </T>
            ))}
            {r.stage === a.stage && editable && (
              <Button
                secondary
                title="Use this copy in the current editable section"
                onPress={() =>
                  Alert.alert(
                    "Restore device copy?",
                    "This deliberately replaces the current editable responses with your preserved device copy. It does not change any closed section.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Use device copy",
                        onPress: () => engine.useRecovery(i),
                      },
                    ],
                  )
                }
              />
            )}
          </Disclosure>
        </Card>
      ))}
      {a.stage === "writing_ready" ? (
        <Card>
          <T heading>A fresh start for your writing.</T>
          <T>
            Your reading answers are locked. Take a break here. Writing starts
            only when you choose to begin.
          </T>
          <Button
            title="Begin writing"
            disabled={busy}
            onPress={() => run("start_writing")}
          />
        </Card>
      ) : a.stage === "completed" ? (
        <>
          <T heading>You made time for progress.</T>
          <Card>
            <T style={s.title}>Reading · Raw practice score</T>
            <T heading style={{ fontSize: 56, lineHeight: 70 }}>
              {a.reading_score}/{a.reading_items.length}
            </T>
            <T>
              {Math.round(
                ((a.reading_score ?? 0) / a.reading_items.length) * 100,
              )}
              % correct. No official scale or proficiency estimate.
            </T>
          </Card>
          <Card>
            <T style={s.title}>Writing · Saved, unassessed</T>
            <Button
              secondary
              title="Share writing responses as text"
              onPress={() =>
                void shareWriting(a).catch((e) =>
                  Alert.alert("Could not share", message(e)),
                )
              }
            />
          </Card>
          {a.writing_tasks.map((t) => {
            const summary = a.writing_summary?.find((x) => x.task_id === t.id);
            return (
              <Card key={t.id}>
                <Disclosure
                  title={`${t.title} · ${summary?.words ?? 0} words · ${summary?.within_range ? "Within" : "Outside"} range`}
                >
                  <T selectable>{t.prompt}</T>
                  <T selectable>
                    {a.writing_answers[t.id] || "No response submitted."}
                  </T>
                  <T>
                    Review task completion, organization, vocabulary, grammar
                    and spelling. Word counts are approximate.
                  </T>
                </Disclosure>
              </Card>
            );
          })}
          <T style={s.title}>Reading corrections</T>
          {a.reading_items.map((q, i) => {
            const r = a.reading_review?.find((r) => r.question_id === q.id),
              answer = a.reading_answers[q.id];
            return (
              <Card key={q.id}>
                <Disclosure
                  title={`${i + 1}. ${q.title} · ${r?.is_correct ? "Correct" : answer ? "Incorrect" : "Unanswered"}`}
                >
                  <T selectable>{q.passage}</T>
                  <T>{q.prompt}</T>
                  <T>
                    Your answer:{" "}
                    {q.choices.find((c) => c.id === answer)?.text ??
                      "Unanswered"}
                  </T>
                  <T>
                    Correct:{" "}
                    {q.choices.find((c) => c.id === r?.correct_option_id)?.text}
                  </T>
                  <T>{r?.explanation}</T>
                </Disclosure>
              </Card>
            );
          })}
        </>
      ) : reading ? (
        <>
          <Eyebrow>
            READING · {index + 1}/{a.reading_items.length}
          </Eyebrow>
          <Card>
            <T style={s.title}>{q.title}</T>
            <T selectable>{q.passage}</T>
          </Card>
          <T heading>{q.prompt}</T>
          {q.choices.map((choice) => (
            <Button
              key={choice.id}
              secondary
              selected={state.reading[q.id] === choice.id}
              disabled={!editable}
              title={`${state.reading[q.id] === choice.id ? "Selected · " : ""}${choice.text}`}
              onPress={() => engine.choose(q.id, choice.id)}
            />
          ))}
          <Button
            secondary
            disabled={!editable}
            selected={state.flags.includes(q.id)}
            title={
              state.flags.includes(q.id)
                ? "Flagged for review"
                : "Flag for review"
            }
            onPress={() => engine.flag(q.id)}
          />
          {index > 0 && (
            <Button
              secondary
              title="Previous question"
              onPress={() => setIndex(index - 1)}
            />
          )}
          {index < a.reading_items.length - 1 && (
            <Button title="Next question" onPress={() => setIndex(index + 1)} />
          )}
          <Disclosure
            title={`question map · ${Object.keys(state.reading).length}/${a.reading_items.length} answered`}
          >
            <View style={{ gap: 8 }}>
              {a.reading_items.map((item, i) => (
                <Button
                  key={item.id}
                  secondary
                  selected={index === i}
                  title={`Question ${i + 1} · ${state.reading[item.id] ? "Answered" : "Unanswered"}${state.flags.includes(item.id) ? " · Flagged" : ""}`}
                  onPress={() => setIndex(i)}
                />
              ))}
            </View>
          </Disclosure>
          <Button
            title="Finish reading"
            disabled={!editable || busy}
            onPress={confirm}
          />
        </>
      ) : (
        <>
          <Eyebrow>
            WRITING ·{" "}
            {a.stage === "writing_a"
              ? "SECTION A · 25 MIN"
              : a.stage === "writing_b"
                ? "SECTION B · 35 MIN"
                : "THREE TASKS · SHARED HOUR"}
          </Eyebrow>
          {a.stage === "writing" &&
            a.writing_tasks.map((t, i) => (
              <Button
                key={t.id}
                secondary
                selected={i === taskIndex}
                title={t.title}
                onPress={() => setTask(i)}
              />
            ))}
          {a.stage === "writing_b" && (
            <T>Section A is closed and cannot be edited.</T>
          )}
          <Card>
            <T style={s.title}>{task.title}</T>
            <T selectable>{task.prompt}</T>
            {task.documents?.map((d, i) => (
              <Card key={i} style={{ backgroundColor: c.lesson }}>
                <T style={s.title}>{d.title}</T>
                <T selectable>{d.text}</T>
              </Card>
            ))}
            <T style={s.small}>
              Target {task.min_words}
              {task.max_words ? "–" + task.max_words : "+"} words
            </T>
          </Card>
          <Input
            multiline
            accessibilityLabel={`Your response: ${task.title}`}
            placeholder="Rédigez votre réponse ici…"
            maxLength={20000}
            editable={editable}
            value={state.writing[task.id] ?? ""}
            onChangeText={(t: string) => engine.write(task.id, t)}
          />
          <T style={s.small}>
            {wordCount(state.writing[task.id] ?? "")} words · Saved, unassessed
          </T>
          <Button
            title={
              a.stage === "writing_a" ? "Finish Section A" : "Finish mock exam"
            }
            disabled={!editable || busy}
            onPress={confirm}
          />
        </>
      )}
      <Disclaimer />
    </Page>
  );
}
