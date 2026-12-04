import type {
  Module,
  Prerequisite,
  Progress,
  QuizAnswer,
  QuizItem,
  MockStage,
  MockAttempt,
  Plan,
} from "./models.ts";
export const PLAN_KEYS = [
  "name",
  "exam",
  "examDate",
  "level",
  "target",
  "daily",
] as const;
export function planFields(input: Partial<Plan>): Partial<Plan> {
  return Object.fromEntries(
    PLAN_KEYS.filter((k) => input[k] !== undefined).map((k) => [k, input[k]]),
  );
}
export function moduleUnlocked(
  id: string,
  userId: string | null,
  prerequisites: Prerequisite[],
  progress: Progress[],
) {
  return (
    !!userId &&
    prerequisites
      .filter((p) => p.module_id === id)
      .every((p) =>
        progress.some(
          (x) => x.module_id === p.prerequisite_id && !!x.passed_at,
        ),
      )
  );
}
export function validSelections(items: QuizItem[], answers: QuizAnswer[]) {
  return answers.filter(
    (a, i) =>
      answers.findIndex((x) => x.question_id === a.question_id) === i &&
      items.some(
        (q) =>
          q.question_id === a.question_id &&
          q.choices.some((c) => c.id === a.option_id),
      ),
  );
}
export const wordCount = (text: string) =>
  (text.trim().match(/\S+/gu) || []).length;
export const editableTaskIds = (a: MockAttempt) =>
  a.writing_tasks
    .filter(
      (t) =>
        a.stage === "writing" ||
        t.id ===
          (a.stage === "writing_a"
            ? "tef-section-a"
            : a.stage === "writing_b"
              ? "tef-section-b"
              : ""),
    )
    .map((t) => t.id);
export function mockPayload(
  a: MockAttempt,
  reading: Record<string, string>,
  writing: Record<string, string>,
  flags: string[],
) {
  return a.stage === "reading"
    ? { stage: a.stage, revision: a.revision, reading, flags }
    : {
        stage: a.stage,
        revision: a.revision,
        writing: Object.fromEntries(
          editableTaskIds(a).map((id) => [id, writing[id] ?? ""]),
        ),
      };
}
// Anchored to a monotonic clock: changing the phone's date cannot grant extra time.
export class ServerClock {
  private server = 0;
  private anchor = 0;
  ready = false;
  private monotonic: () => number;
  constructor(monotonic: () => number = () => performance.now()) {
    this.monotonic = monotonic;
  }
  sync(serverNow: string) {
    this.server = Date.parse(serverNow);
    this.anchor = this.monotonic();
    this.ready = Number.isFinite(this.server);
  }
  now() {
    return this.server + Math.max(0, this.monotonic() - this.anchor);
  }
  remaining(deadline: string | null) {
    return !deadline
      ? null
      : Math.max(0, Math.ceil((Date.parse(deadline) - this.now()) / 1000));
  }
  invalidate() {
    this.ready = false;
  }
}
export const isTimed = (stage: MockStage) =>
  ["reading", "writing", "writing_a", "writing_b"].includes(stage);
