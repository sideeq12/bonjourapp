import type { MockAttempt, MockResponse, AsyncStatus } from "./models.ts";
import { ServerClock, mockPayload, isTimed } from "./rules.ts";
export type Recovery = {
  stage: string;
  reading: Record<string, string>;
  writing: Record<string, string>;
  flags: string[];
  reason: string;
};
export type MockDraft = {
  stage: string;
  revision: number;
  reading: Record<string, string>;
  writing: Record<string, string>;
  flags: string[];
  dirty: boolean;
  recovery: Recovery[];
  needsReload?: boolean;
};
export type MockState = {
  attempt: MockAttempt | null;
  reading: Record<string, string>;
  writing: Record<string, string>;
  flags: string[];
  dirty: boolean;
  edits: number;
  status: AsyncStatus;
  error: string | null;
  needsReload: boolean;
  recovery: Recovery[];
};
export class MockEngine {
  state: MockState = {
    attempt: null,
    reading: {},
    writing: {},
    flags: [],
    dirty: false,
    edits: 0,
    status: "idle",
    error: null,
    needsReload: false,
    recovery: [],
  };
  readonly clock: ServerClock;
  private listeners = new Set<() => void>();
  private queue = Promise.resolve();
  private disposed = false;
  private request: (
    action: string,
    id: string | null,
    paper: string | null,
    payload: object,
  ) => Promise<MockResponse>;
  private disk: {
    read: (id: string) => Promise<MockDraft | null>;
    write: (id: string, value: MockDraft) => Promise<void>;
  };
  private assert: () => void;
  constructor(
    request: MockEngine["request"],
    disk: MockEngine["disk"],
    assert: () => void = () => {},
    monotonic?: () => number,
  ) {
    this.request = request;
    this.disk = disk;
    this.assert = assert;
    this.clock = new ServerClock(monotonic);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.state;
  private emit(patch: Partial<MockState> = {}) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  private persist() {
    const a = this.state.attempt;
    if (!a) return Promise.resolve();
    const d: MockDraft = {
      stage: a.stage,
      revision: a.revision,
      reading: { ...this.state.reading },
      writing: { ...this.state.writing },
      flags: [...this.state.flags],
      dirty: this.state.dirty,
      recovery: [...this.state.recovery],
      needsReload: this.state.needsReload,
    };
    return this.disk.write(a.id, d);
  }
  private preserve(reason: string) {
    const a = this.state.attempt;
    if (!a || !this.state.dirty) return;
    this.state = {
      ...this.state,
      recovery: [
        ...this.state.recovery,
        {
          stage: a.stage,
          reading: { ...this.state.reading },
          writing: { ...this.state.writing },
          flags: [...this.state.flags],
          reason,
        },
      ],
    };
  }
  canEdit() {
    const a = this.state.attempt;
    return (
      !!a &&
      isTimed(a.stage) &&
      this.clock.ready &&
      (this.clock.remaining(a.deadline) ?? 0) > 0 &&
      !this.state.needsReload
    );
  }
  private edit(patch: Partial<MockState>) {
    this.assert();
    if (!this.canEdit()) return false;
    this.emit({
      ...patch,
      dirty: true,
      edits: this.state.edits + 1,
      status: "saving",
      error: null,
    });
    void this.persist().catch(() =>
      this.emit({
        status: "error",
        error:
          "Device storage could not save this draft. Keep this screen open.",
      }),
    );
    return true;
  }
  choose(id: string, option: string) {
    const a = this.state.attempt;
    if (
      a?.stage !== "reading" ||
      !a.reading_items.some(
        (q) => q.id === id && q.choices.some((c) => c.id === option),
      )
    )
      return false;
    return this.edit({ reading: { ...this.state.reading, [id]: option } });
  }
  flag(id: string) {
    if (this.state.attempt?.stage !== "reading") return false;
    return this.edit({
      flags: this.state.flags.includes(id)
        ? this.state.flags.filter((x) => x !== id)
        : [...this.state.flags, id],
    });
  }
  write(id: string, text: string) {
    const a = this.state.attempt;
    if (
      !a ||
      text.length > 20000 ||
      !(
        a.stage === "writing" ||
        id ===
          (a.stage === "writing_a"
            ? "tef-section-a"
            : a.stage === "writing_b"
              ? "tef-section-b"
              : "")
      )
    )
      return false;
    return this.edit({ writing: { ...this.state.writing, [id]: text } });
  }
  private apply(data: MockResponse, version: number) {
    const before = this.state.attempt;
    const changed = !!before && before.stage !== data.attempt.stage;
    if (changed && this.state.dirty) {
      const local =
        before.stage === "reading" ? this.state.reading : this.state.writing;
      const remote =
        before.stage === "reading"
          ? data.attempt.reading_answers
          : data.attempt.writing_answers;
      if (Object.entries(local).some(([k, v]) => (remote[k] ?? "") !== v))
        this.preserve(
          "These device changes missed the section deadline or were not accepted. They are not part of the submitted result.",
        );
    }
    this.clock.sync(data.server_now);
    const replace = changed || version === this.state.edits;
    this.emit({
      attempt: data.attempt,
      ...(replace
        ? {
            reading: { ...data.attempt.reading_answers },
            writing: { ...data.attempt.writing_answers },
            flags: [...data.attempt.flags],
            dirty: false,
          }
        : {}),
      status: replace ? "saved" : this.state.dirty ? "saving" : "saved",
      error: null,
    });
  }
  run(
    action: string,
    {
      id,
      paper,
      restore = false,
    }: { id?: string; paper?: string; restore?: boolean } = {},
  ) {
    const operation = this.queue
      .catch(() => {})
      .then(async () => {
        this.assert();
        if (this.disposed) return;
        const before = this.state;
        const attempt = before.attempt;
        const version = action === "read" && before.dirty ? -1 : before.edits;
        const payload =
          [
            "save",
            "finish_reading",
            "finish_writing_a",
            "finish_writing",
          ].includes(action) && attempt
            ? mockPayload(attempt, before.reading, before.writing, before.flags)
            : {};
        this.emit({
          status: action === "save" ? "saving" : "loading",
          error: null,
        });
        try {
          const result = await this.request(
            action,
            id ?? attempt?.id ?? null,
            paper ?? null,
            payload,
          );
          this.assert();
          if (this.disposed) return;
          const cached = restore
            ? await this.disk.read(result.attempt.id)
            : null;
          this.assert();
          if (
            action === "read" &&
            before.dirty &&
            attempt &&
            result.attempt.stage === attempt.stage &&
            result.attempt.revision !== attempt.revision
          ) {
            this.preserve(
              "Another device changed this attempt. Your edits are retained for explicit reconciliation, not submitted.",
            );
            this.emit({ needsReload: true });
          }
          this.apply(result, version);
          if (cached) {
            this.state = { ...this.state, recovery: cached.recovery ?? [] };
            if (cached.dirty) {
              if (
                cached.stage === result.attempt.stage &&
                cached.revision === result.attempt.revision &&
                !cached.needsReload &&
                result.attempt.stage !== "completed"
              ) {
                this.state = {
                  ...this.state,
                  reading: { ...this.state.reading, ...cached.reading },
                  writing: { ...this.state.writing, ...cached.writing },
                  flags: cached.flags,
                  dirty: true,
                  edits: this.state.edits + 1,
                };
              } else {
                this.state = {
                  ...this.state,
                  recovery: [
                    ...this.state.recovery,
                    {
                      ...cached,
                      reason:
                        "This older unsynced device copy was preserved. It is not part of the server result.",
                    },
                  ],
                  needsReload:
                    cached.stage === result.attempt.stage &&
                    result.attempt.stage !== "completed",
                };
              }
            }
            this.emit();
          }
          if (this.state.needsReload)
            this.emit({
              status: "error",
              error:
                "This attempt changed on another device. Preserve your device copy and reload before editing.",
            });
          await this.persist();
          return result;
        } catch (e) {
          if (this.disposed) return;
          const error =
            e && typeof e === "object" && "message" in e
              ? String(e.message)
              : "Could not connect. Device work is retained.";
          this.emit({
            error,
            status: /network|fetch|abort|timeout/i.test(error)
              ? "offline"
              : "error",
            needsReload:
              /changed|revision|reload/i.test(error) || this.state.needsReload,
          });
          await this.persist();
          throw e;
        }
      });
    this.queue = operation.then(() => {}).catch(() => {});
    return operation;
  }
  async save() {
    if (!this.state.dirty || this.state.needsReload) return;
    await this.run("save");
  }
  async reconcile() {
    if (this.state.dirty && this.canEdit()) await this.save();
    else await this.run("read");
  }
  async reload() {
    this.preserve(
      "Device copy preserved before reloading the latest server revision. Not submitted.",
    );
    this.emit({ dirty: false, needsReload: false });
    await this.run("read");
    await this.persist();
  }
  // Explicit user choice only. A recovered copy is never silently written back.
  useRecovery(index: number) {
    const r = this.state.recovery[index],
      a = this.state.attempt;
    if (!r || !a || r.stage !== a.stage || !this.canEdit()) return false;
    return this.edit({
      reading: { ...this.state.reading, ...r.reading },
      writing: { ...this.state.writing, ...r.writing },
      flags: r.flags,
    });
  }
  freeze() {
    this.clock.invalidate();
    this.emit({ status: "offline" });
  }
  dispose() {
    try {
      void this.persist().catch(() => {});
    } catch {}
    this.disposed = true;
    this.listeners.clear();
  }
}
