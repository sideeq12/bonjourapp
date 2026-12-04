import { supabase, checked, accountClient } from "./client";
import { accountScope } from "./scope";
import { readCache, writeCache } from "./cache";
import type {
  Module,
  Prerequisite,
  Lesson,
  Task,
  Progress,
  Studied,
  QuizMeta,
  Submission,
  Quiz,
  QuizAnswer,
  Correction,
  QuizResult,
  Plan,
  MockResponse,
  MockPaper,
  MockAttempt,
} from "./models";
import { planFields, validSelections } from "./rules";
export async function catalogue() {
  try {
    const [m, p] = await Promise.all([
      supabase.from("bj_modules").select("*").order("position"),
      supabase.from("bj_module_prerequisites").select("*"),
    ]);
    const result = {
      modules: checked(m) as Module[],
      prerequisites: checked(p) as Prerequisite[],
      offline: false,
    };
    await writeCache("public", "catalogue", result);
    return result;
  } catch (e) {
    const cached = await readCache<{
      modules: Module[];
      prerequisites: Prerequisite[];
    }>("public", "catalogue");
    if (cached) return { ...cached, offline: true };
    throw e;
  }
}
export type Dashboard = {
  progress: Progress[];
  studied: Studied[];
  attempts: QuizMeta[];
  submissions: Submission[];
  quizCount: number;
};
export async function dashboard() {
  const scope = accountScope();
  const r = await Promise.all([
    accountClient().from("bj_module_progress").select("*"),
    accountClient()
      .from("bj_lesson_progress")
      .select("lesson_id,bj_lessons(module_id)"),
    accountClient()
      .from("bj_quiz_attempts")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(100),
    accountClient()
      .from("bj_submissions")
      .select("id,task_id,status,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    accountClient()
      .from("bj_quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted"),
  ]);
  scope.assert();
  r.forEach(checked);
  const result: Dashboard = {
    progress: r[0].data as any,
    studied: r[1].data as any,
    attempts: r[2].data as any,
    submissions: r[3].data as any,
    quizCount: r[4].count ?? 0,
  };
  await writeCache(scope.owner, "dashboard", result);
  scope.assert();
  return result;
}
export async function moduleContent(id: string) {
  const scope = accountScope();
  try {
    const r = await Promise.all([
      accountClient()
        .from("bj_lessons")
        .select("*")
        .eq("module_id", id)
        .order("position"),
      accountClient()
        .from("bj_tasks")
        .select("*")
        .eq("module_id", id)
        .order("kind")
        .order("position"),
    ]);
    scope.assert();
    const data = {
      lessons: checked(r[0]) as Lesson[],
      tasks: checked(r[1]) as Task[],
      offline: false,
    };
    if (!data.lessons.length)
      throw Error("This module is locked or unavailable.");
    await writeCache(scope.owner, "module." + id, data);
    scope.assert();
    return data;
  } catch (e) {
    scope.assert();
    if (
      e instanceof TypeError ||
      /network|fetch|abort|timeout/i.test(String((e as any)?.message))
    ) {
      const cached = await readCache<{ lessons: Lesson[]; tasks: Task[] }>(
        scope.owner,
        "module." + id,
      );
      scope.assert();
      if (cached) return { ...cached, offline: true };
    }
    throw e;
  }
}
export async function pendingLessons() {
  const s = accountScope();
  return (
    (await readCache<{ lesson: string; module: string }[]>(
      s.owner,
      "pendingStudy",
    )) ?? []
  );
}
export async function markLesson(lesson: string, module: string) {
  const scope = accountScope();
  try {
    checked(
      await accountClient().rpc("bj_mark_lesson_studied", { p_lesson: lesson }),
    );
    scope.assert();
    return false;
  } catch (e) {
    scope.assert();
    if (!/network|fetch|abort|timeout/i.test(String((e as any)?.message)))
      throw e;
    const list = await pendingLessons();
    scope.assert();
    if (!list.some((x) => x.lesson === lesson))
      await writeCache(scope.owner, "pendingStudy", [
        ...list,
        { lesson, module },
      ]);
    return true;
  }
}
export async function syncPending() {
  const s = accountScope();
  for (const x of await pendingLessons()) {
    s.assert();
    checked(
      await accountClient().rpc("bj_mark_lesson_studied", {
        p_lesson: x.lesson,
      }),
    );
    s.assert();
    const remaining = await pendingLessons();
    s.assert();
    await writeCache(
      s.owner,
      "pendingStudy",
      remaining.filter((p) => p.lesson !== x.lesson),
    );
  }
}
export async function loadPlan() {
  const s = accountScope();
  const row = checked(
    await accountClient()
      .from("bj_profiles")
      .select("settings")
      .eq("user_id", s.owner)
      .maybeSingle(),
  );
  s.assert();
  return (row?.settings ?? null) as Partial<Plan> | null;
}
export async function savePlan(plan: Plan) {
  const s = accountScope();
  checked(
    await accountClient()
      .from("bj_profiles")
      .upsert({
        user_id: s.owner,
        settings: planFields(plan),
        updated_at: new Date().toISOString(),
      }),
  );
  s.assert();
  await writeCache(s.owner, "plan", plan);
}
export async function startQuiz(module: string): Promise<Quiz> {
  const scope = accountScope();
  try {
    await syncPending();
    scope.assert();
    const id = checked(
      await accountClient().rpc("bj_start_quiz", { p_module: module }),
    ) as string;
    scope.assert();
    const [items, draft] = await Promise.all([
      accountClient()
        .from("bj_attempt_items")
        .select("*")
        .eq("attempt_id", id)
        .order("position"),
      accountClient()
        .from("bj_quiz_drafts")
        .select("answers")
        .eq("attempt_id", id)
        .maybeSingle(),
    ]);
    scope.assert();
    const questions = checked(items) as any;
    const local = await readCache<Quiz>(scope.owner, "quiz." + module);
    const dirty = local?.id === id && local.dirty;
    const q: Quiz = {
      id,
      module_id: module,
      items: questions,
      answers: validSelections(
        questions,
        dirty ? local!.answers : (checked(draft)?.answers ?? []),
      ),
      index: local?.id === id ? local.index : 0,
      dirty: !!dirty,
    };
    await writeCache(scope.owner, "quiz." + module, q);
    return q;
  } catch (e) {
    scope.assert();
    if (/network|fetch|abort|timeout/i.test(String((e as any)?.message))) {
      const cached = await readCache<Quiz>(scope.owner, "quiz." + module);
      if (cached) return cached;
    }
    throw e;
  }
}
export async function saveQuiz(q: Quiz) {
  const s = accountScope();
  checked(
    await accountClient().rpc("bj_save_quiz_draft", {
      p_attempt: q.id,
      p_answers: q.answers,
    }),
  );
  s.assert();
}
export async function submitQuiz(q: Quiz) {
  const s = accountScope();
  if (q.answers.length !== q.items.length)
    throw Error("Answer all 20 questions before submitting.");
  const result = checked(
    await accountClient().rpc("bj_submit_quiz", {
      p_attempt: q.id,
      p_answers: q.answers,
    }),
  ) as QuizResult;
  s.assert();
  const review = checked(
    await accountClient()
      .from("bj_attempt_answers")
      .select("*")
      .eq("attempt_id", q.id),
  ) as Correction[];
  s.assert();
  const completed = { ...q, dirty: false, result, review };
  await writeCache(s.owner, "quiz." + q.module_id, completed);
  return completed;
}
export async function submissions(task: string, offset = 0) {
  const s = accountScope();
  const data = checked(
    await accountClient()
      .from("bj_submissions")
      .select("*")
      .eq("task_id", task)
      .order("created_at", { ascending: false })
      .range(offset, offset + 9),
  ) as Submission[];
  s.assert();
  return data;
}
export async function submitWriting(task: string, body: string) {
  const s = accountScope();
  if (!body.trim() || body.length > 20000)
    throw Error("Write a response of at most 20,000 characters.");
  const id = checked(
    await accountClient().rpc("bj_submit_task", {
      p_task: task,
      p_body: body,
      p_audio_path: null,
    }),
  );
  s.assert();
  return id;
}
export async function uploadRecording(
  task: string,
  bytes: Uint8Array,
  path: string,
) {
  const s = accountScope();
  if (!path.startsWith(s.owner + "/") || bytes.byteLength > 10485760)
    throw Error("Use a private recording under 10 MB.");
  checked(
    await accountClient()
      .storage.from("bonjour-recordings")
      .upload(
        path,
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ) as ArrayBuffer,
        { contentType: "audio/mp4", upsert: false },
      ),
  );
  try {
    s.assert();
    const id = checked(
      await accountClient().rpc("bj_submit_task", {
        p_task: task,
        p_body: null,
        p_audio_path: path,
      }),
    );
    s.assert();
    return id;
  } catch (e) {
    await accountClient().storage.from("bonjour-recordings").remove([path]);
    throw e;
  }
}
export async function signedAudio(path: string) {
  const s = accountScope();
  if (!path.startsWith(s.owner + "/"))
    throw Error("Recording does not belong to this account.");
  const data = checked(
    await accountClient()
      .storage.from("bonjour-recordings")
      .createSignedUrl(path, 60),
  );
  s.assert();
  if (!data?.signedUrl)
    throw Error("Private playback is unavailable. Renew the link.");
  return data.signedUrl;
}
export async function mockCatalogue() {
  const s = accountScope();
  const [p, h] = await Promise.all([
    accountClient().from("bj_mock_papers").select("*").order("id"),
    accountClient()
      .from("bj_mock_attempts")
      .select("id,paper_id,exam,stage,started_at,completed_at,reading_score")
      .order("started_at", { ascending: false })
      .limit(50),
  ]);
  s.assert();
  return {
    papers: checked(p) as MockPaper[],
    history: checked(h) as MockAttempt[],
  };
}
export async function mockAction(
  action: string,
  id: string | null,
  paper: string | null,
  payload: object = {},
): Promise<MockResponse> {
  const s = accountScope();
  const data = checked(
    await accountClient().rpc("bj_mock_action", {
      p_action: action,
      p_attempt: id,
      p_paper: paper,
      p_payload: payload,
    }),
  ) as MockResponse;
  s.assert();
  return data;
}
