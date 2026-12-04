import React, { useEffect, useState, useRef } from "react";
import { View, Switch } from "react-native";
import { Page, T, Card, Button, Eyebrow, c, s, Bar } from "../ui/theme";
import {
  ModuleCard,
  Notice,
  Disclaimer,
  Input,
  Disclosure,
  Speak,
} from "./common";
import { useCloud } from "../cloud/CloudProvider";
import { useAuth } from "../auth/AuthProvider";
import * as repo from "../cloud/repository";
import { readCache, writeCache } from "../cloud/cache";
import { accountScope } from "../cloud/scope";
import { message } from "../cloud/client";
import { moduleUnlocked } from "../cloud/rules";
import type { LessonBlock, Lesson, Task, Quiz } from "../cloud/models";
function Checklist({ items }: { items: string[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <View style={{ gap: 12 }}>
      {items.map((x, i) => (
        <View key={i} style={s.row}>
          <Switch
            accessibilityLabel={x}
            value={selected.includes(x)}
            onValueChange={(v) =>
              setSelected((a) => (v ? [...a, x] : a.filter((t) => t !== x)))
            }
          />
          <T style={{ flex: 1 }}>{x}</T>
        </View>
      ))}
    </View>
  );
}
export function Block({ block: b }: { block: LessonBlock }) {
  switch (b.type) {
    case "explanation":
      return <T selectable>{b.text}</T>;
    case "worked_examples":
      return (
        <View style={{ gap: 12 }}>
          {b.items?.map((item, i) =>
            typeof item === "string" ? (
              <T key={i}>{item}</T>
            ) : (
              <Card key={i} style={{ backgroundColor: c.lesson }}>
                <T style={s.title} selectable>
                  {item.sentence}
                </T>
                <T>{item.explanation}</T>
                <Speak text={item.sentence} />
                <Eyebrow>ANOTHER CONTEXT</Eyebrow>
                <T selectable>{item.transfer}</T>
                <Speak text={item.transfer} />
              </Card>
            ),
          )}
        </View>
      );
    case "guided_practice":
    case "review":
      return (
        <Card style={{ backgroundColor: c.tip }}>
          <T>{b.instructions}</T>
        </Card>
      );
    case "self_check":
      return (
        <Card>
          <T style={s.title}>Before you continue</T>
          <Checklist
            items={(b.items ?? []).filter(
              (x): x is string => typeof x === "string",
            )}
          />
          <T style={s.small}>Self-review does not mark this lesson studied.</T>
        </Card>
      );
    case "reading":
      return (
        <Card>
          <T style={s.title}>Read in French</T>
          <T selectable>{b.text}</T>
        </Card>
      );
    case "listening":
      return (
        <Card>
          <T style={s.title}>Listen and understand</T>
          <Speak text={b.text ?? ""} />
          <Disclosure title="learning script">
            <T selectable>{b.text}</T>
          </Disclosure>
        </Card>
      );
    case "writing":
      return (
        <Card>
          <T style={s.title}>Build your writing</T>
          <T>{b.instructions}</T>
          <Disclosure title="example opening · not a full answer">
            <T selectable>{b.model_opening}</T>
          </Disclosure>
        </Card>
      );
    case "speaking":
      return (
        <Card>
          <T style={s.title}>Try saying it</T>
          <T selectable>{b.instructions}</T>
          <Checklist items={b.checklist ?? []} />
        </Card>
      );
    default:
      return (
        <Card>
          <T>
            This lesson includes a newer content type. Refresh the app or
            continue with the available material.
          </T>
        </Card>
      );
  }
}
export function Learn({ navigation }: any) {
  const data = useCloud();
  const [search, setSearch] = useState("");
  const list = data.modules.filter((m) =>
    `${m.position} ${m.title} ${m.stage}`
      .toLocaleLowerCase()
      .includes(search.toLocaleLowerCase()),
  );
  return (
    <Page>
      <Eyebrow>LEARN, ONE SMALL STEP AT A TIME</Eyebrow>
      <T heading>Your French starts here.</T>
      <T>
        Forty modules, from foundations to TCF preparation. Your exam choice
        does not change this shared curriculum.
      </T>
      <Notice />
      <Input
        accessibilityLabel="Search modules by number, title or stage"
        placeholder="Search modules or stages"
        value={search}
        onChangeText={setSearch}
      />
      {!list.length && !data.loading && (
        <Card>
          <T>No matching modules.</T>
          <Button
            title="Refresh catalogue"
            onPress={() => void data.refresh()}
          />
        </Card>
      )}
      {list.map((m) => (
        <ModuleCard key={m.id} module={m} navigation={navigation} />
      ))}
      <Disclaimer />
    </Page>
  );
}
export function ModuleScreen({ route, navigation }: any) {
  const { id } = route.params;
  const data = useCloud(),
    { session } = useAuth();
  const m = data.modules.find((x) => x.id === id);
  const [content, setContent] = useState<{
      lessons: Lesson[];
      tasks: Task[];
      offline: boolean;
    } | null>(null),
    [index, setIndex] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const load = () => {
    let live = true;
    setBusy(true);
    repo
      .moduleContent(id)
      .then((x) => {
        if (live) {
          setContent(x);
          setIndex(
            Math.max(
              0,
              x.lessons.findIndex(
                (l) =>
                  !data.dashboard.studied.some((s) => s.lesson_id === l.id),
              ),
            ),
          );
        }
      })
      .catch((e) => live && setError(message(e)))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  };
  useEffect(load, [id, session?.user.id]);
  const open = moduleUnlocked(
    id,
    session?.user.id ?? null,
    data.prerequisites,
    data.dashboard.progress,
  );
  if (!session || !open)
    return (
      <Page>
        {m && <ModuleCard module={m} navigation={navigation} />}
        <T>
          Sign in and complete the prerequisite before opening these lessons.
        </T>
        <Button
          title="Account"
          onPress={() => navigation.navigate("Account")}
        />
      </Page>
    );
  const lesson = content?.lessons[index];
  return (
    <Page resetKey={lesson?.id}>
      <Eyebrow>
        MODULE {m?.position} · {m?.stage}
      </Eyebrow>
      <Notice />
      {error && (
        <Card style={{ backgroundColor: c.wrong }}>
          <T accessibilityRole="alert">{error}</T>
          <Button title="Retry loading" onPress={load} />
        </Card>
      )}
      {!lesson ? (
        <T>{busy ? "Loading lessons…" : "No lesson available."}</T>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            {content!.lessons.map((l, i) => (
              <Button
                key={l.id}
                secondary
                selected={i === index}
                title={`${data.dashboard.studied.some((p) => p.lesson_id === l.id) ? "Studied · " : ""}${i + 1}. ${l.title}`}
                onPress={() => setIndex(i)}
              />
            ))}
          </View>
          <T heading>{lesson.title}</T>
          {content?.offline && <T>Saved lesson · Offline</T>}
          {lesson.blocks.map((b, i) => (
            <Block key={lesson.id + i} block={b} />
          ))}
          <T accessibilityLiveRegion="polite">{notice}</T>
          {index > 0 && (
            <Button
              secondary
              title="Previous lesson"
              onPress={() => setIndex(index - 1)}
            />
          )}
          <Button
            disabled={busy}
            title={
              busy
                ? "Saving…"
                : index === content!.lessons.length - 1
                  ? "Finish lesson & go to Practice"
                  : "Mark studied & continue"
            }
            onPress={() => {
              setBusy(true);
              setError("");
              data
                .mark(lesson.id, id)
                .then((pending) => {
                  setNotice(
                    pending
                      ? "Studied on this device. Connect to synchronize before starting the quiz."
                      : "Studied lesson saved to your account.",
                  );
                  if (index < content!.lessons.length - 1) setIndex(index + 1);
                  else navigation.replace("ModulePractice", { id });
                })
                .catch((e) => setError(message(e)))
                .finally(() => setBusy(false));
            }}
          />
        </>
      )}
      <Disclaimer />
    </Page>
  );
}
export function ModulePractice({ route, navigation }: any) {
  const { id } = route.params;
  const data = useCloud(),
    { session } = useAuth();
  const m = data.modules.find((x) => x.id === id);
  const [tasks, setTasks] = useState<Task[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    repo
      .moduleContent(id)
      .then((c) => live && setTasks(c.tasks))
      .catch((e) => live && setError(message(e)));
    return () => {
      live = false;
    };
  }, [id, session?.user.id]);
  const count = data.dashboard.studied.filter(
    (x) => x.bj_lessons?.module_id === id && !x.pending,
  ).length;
  return (
    <Page>
      <Eyebrow>MODULE {m?.position} PRACTICE</Eyebrow>
      <T heading>{m?.title ?? "Module practice"}</T>
      <Notice />
      {error && <T accessibilityRole="alert">{error}</T>}
      <Card>
        <T style={s.title}>Module quiz</T>
        <T>
          20 questions. Answer all questions, then submit for your score and
          explanations. Aim for 16/20.
        </T>
        <T>{count}/4 studied lessons synchronized</T>
        <Button
          title={count >= 4 ? "Start or resume quiz" : "Continue lessons"}
          onPress={() =>
            navigation.navigate(count >= 4 ? "Quiz" : "Module", { id })
          }
        />
      </Card>
      <T style={s.title}>Write it. Say it.</T>
      <T>These responses are saved for self-review and remain unassessed.</T>
      {tasks.map((t) => (
        <Card key={t.id}>
          <T style={s.title}>
            {t.kind === "writing" ? "Writing" : "Speaking"} ·{" "}
            {t.position === 1 ? "First response" : "Revise and transfer"}
          </T>
          <T>{t.prompt}</T>
          <Button
            title="Open task"
            onPress={() => navigation.navigate("Task", { task: t })}
          />
        </Card>
      ))}
      <Disclaimer />
    </Page>
  );
}
export function QuizScreen({ route, navigation }: any) {
  const { id } = route.params;
  const { session } = useAuth(),
    data = useCloud();
  const [quiz, setQuiz] = useState<Quiz | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saveStatus, setSaveStatus] = useState("");
  const current = useRef<Quiz | null>(null),
    queue = useRef(Promise.resolve()),
    version = useRef(0),
    alive = useRef(true);
  const scope = useRef<ReturnType<typeof accountScope> | null>(null);
  const apply = (q: Quiz) => {
    current.current = q;
    if (alive.current) setQuiz(q);
  };
  const open = () => {
    setBusy(true);
    setError("");
    repo
      .startQuiz(id)
      .then(apply)
      .catch((e) => setError(message(e)))
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    alive.current = true;
    scope.current = accountScope();
    open();
    return () => {
      alive.current = false;
    };
  }, [id, session?.user.id]);
  const save = () => {
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        scope.current!.assert();
        const q = current.current;
        if (!q || !q.dirty || q.result) return;
        const edit = version.current;
        await repo.saveQuiz(q);
        scope.current!.assert();
        if (edit === version.current && alive.current) {
          const next = { ...current.current!, dirty: false };
          apply(next);
          await writeCache(scope.current!.owner, "quiz." + id, next);
          setSaveStatus("Saved to your account.");
        }
      });
    queue.current = operation.catch(() => {});
    return operation;
  };
  const choose = (option_id: string) => {
    if (!quiz || quiz.result || busy) return;
    version.current++;
    const question_id = quiz.items[quiz.index].question_id;
    const next = {
      ...quiz,
      answers: [
        ...quiz.answers.filter((a) => a.question_id !== question_id),
        { question_id, option_id },
      ],
      dirty: true,
    };
    apply(next);
    setSaveStatus("Saved on this device. Synchronizing…");
    void writeCache(scope.current!.owner, "quiz." + id, next)
      .then(save)
      .catch(
        (e) =>
          alive.current &&
          setSaveStatus("Device choices retained. " + message(e)),
      );
  };
  if (!quiz)
    return (
      <Page>
        <T heading>Module quiz</T>
        <T>{busy ? "Opening your server attempt…" : error}</T>
        <Button title="Retry" disabled={busy} onPress={open} />
      </Page>
    );
  if (quiz.result)
    return (
      <Page>
        <Eyebrow>SERVER-SAVED RESULT</Eyebrow>
        <T heading>
          {quiz.result.passed ? "Bien joué!" : "Every small step counts."}
        </T>
        <T heading style={{ fontSize: 56, lineHeight: 70 }}>
          {quiz.result.score}/{quiz.result.total}
        </T>
        <T>
          {quiz.result.passed
            ? "Your persisted pass can unlock the next module."
            : "Review the explanations, then try again. A previous pass remains saved."}
        </T>
        {quiz.review?.map((r) => {
          const q = quiz.items.find((x) => x.question_id === r.question_id);
          return (
            <Card key={r.question_id}>
              <T style={s.title}>
                {r.is_correct ? "Correct" : "Let’s learn from this one."}
              </T>
              <T>{q?.prompt}</T>
              <T>
                Your answer:{" "}
                {q?.choices.find((c) => c.id === r.option_id)?.text}
              </T>
              <T>
                Correct:{" "}
                {q?.choices.find((c) => c.id === r.correct_option_id)?.text}
              </T>
              <T>{r.explanation}</T>
            </Card>
          );
        })}
        <Button title="Try again" onPress={open} />
        <Button
          secondary
          title="Return to lessons"
          onPress={() => navigation.replace("Module", { id })}
        />
        <Button
          title="Explore next module"
          onPress={() => navigation.navigate("Tabs", { screen: "Learn" })}
        />
      </Page>
    );
  const item = quiz.items[quiz.index],
    selected = quiz.answers.find(
      (a) => a.question_id === item.question_id,
    )?.option_id;
  const move = (index: number) => {
    const next = { ...current.current!, index };
    apply(next);
    void writeCache(scope.current!.owner, "quiz." + id, next).catch((e) =>
      setError(message(e)),
    );
    void save().catch((e) => setSaveStatus(message(e)));
  };
  return (
    <Page resetKey={item.question_id}>
      <Eyebrow>
        {item.skill.toUpperCase()} · QUESTION {quiz.index + 1} OF{" "}
        {quiz.items.length}
      </Eyebrow>
      <Bar
        value={quiz.answers.length}
        total={quiz.items.length}
        label="Answers selected"
      />
      {item.stimulus && (
        <Card>
          <T selectable>{item.stimulus}</T>
        </Card>
      )}
      {item.listening_text && (
        <Card>
          <Speak text={item.listening_text} />
          <Disclosure title="learning script">
            <T selectable>{item.listening_text}</T>
          </Disclosure>
        </Card>
      )}
      <T heading>{item.prompt}</T>
      {item.choices.map((c) => (
        <Button
          key={c.id}
          secondary
          selected={selected === c.id}
          disabled={busy}
          title={`${selected === c.id ? "Selected · " : ""}${c.text}`}
          onPress={() => choose(c.id)}
        />
      ))}
      <T style={s.small} accessibilityLiveRegion="polite">
        {saveStatus ||
          "Choices save locally and synchronize to your account. Feedback appears after final submission."}
      </T>
      {error && <T accessibilityRole="alert">{error}</T>}
      {quiz.index > 0 && (
        <Button
          secondary
          title="Previous"
          onPress={() => move(quiz.index - 1)}
        />
      )}
      {quiz.index < quiz.items.length - 1 && (
        <Button title="Next" onPress={() => move(quiz.index + 1)} />
      )}
      <Button
        title={busy ? "Submitting…" : `Submit all ${quiz.items.length} answers`}
        disabled={busy || quiz.answers.length !== quiz.items.length}
        onPress={() => {
          setBusy(true);
          setError("");
          void queue.current
            .catch(() => {})
            .then(() => repo.submitQuiz(current.current!))
            .then(async (q) => {
              scope.current!.assert();
              apply(q);
              await data.refresh();
            })
            .catch((e) => setError(message(e)))
            .finally(() => setBusy(false));
        }}
      />
      <Button
        secondary
        title="Save & leave quiz"
        onPress={() => {
          void save().catch(() => {});
          navigation.goBack();
        }}
      />
    </Page>
  );
}
