import React, { useState, useEffect, useRef } from "react";
import { Page, T, Card, Button, Eyebrow, s, c } from "../ui/theme";
import { Input, Disclosure, Disclaimer } from "./common";
import { Recording, PrivatePlayback } from "./recording";
import { useAuth } from "../auth/AuthProvider";
import { accountScope } from "../cloud/scope";
import { readCache, writeCache } from "../cloud/cache";
import { submissions, submitWriting } from "../cloud/repository";
import { wordCount } from "../cloud/rules";
import { message } from "../cloud/client";
import type { Task, Submission } from "../cloud/models";
export function TaskScreen({ route }: any) {
  const task = route.params.task as Task,
    { session } = useAuth();
  const [body, setBody] = useState(""),
    [history, setHistory] = useState<Submission[]>([]),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [more, setMore] = useState(true);
  const changed = useRef(false),
    live = useRef(true),
    offset = useRef(0),
    editVersion = useRef(0);
  const owner = session?.user.id;
  const key = "task." + task.id;
  const load = async (reset = false) => {
    if (!owner) return;
    const scope = accountScope();
    const rows = await submissions(task.id, reset ? 0 : offset.current);
    scope.assert();
    if (!live.current) return;
    setHistory((h) => (reset ? rows : [...h, ...rows]));
    offset.current = (reset ? 0 : offset.current) + rows.length;
    setMore(rows.length === 10);
    return rows;
  };
  useEffect(() => {
    live.current = true;
    changed.current = false;
    setReady(false);
    if (owner)
      void (async () => {
        const local = await readCache<{ body: string; dirty: boolean }>(
          owner,
          key,
        );
        if (!live.current) return;
        if (local) {
          setBody(local.body);
          changed.current = !!local.dirty;
        }
        try {
          const rows = await load(true);
          if (!local?.dirty && !changed.current && rows?.[0]?.body)
            setBody(rows[0].body);
        } catch (e) {
          if (live.current) setStatus(message(e));
        } finally {
          if (live.current) setReady(true);
        }
      })();
    return () => {
      live.current = false;
    };
  }, [owner, task.id]);
  const edit = (text: string) => {
    if (!owner) return;
    changed.current = true;
    editVersion.current++;
    setBody(text);
    setStatus("Saving on this device…");
    void writeCache(owner, key, { body: text, dirty: true })
      .then(() => live.current && setStatus("Draft saved on this device."))
      .catch(
        () =>
          live.current &&
          setStatus("Device storage is full. Keep this editor open."),
      );
  };
  const save = async () => {
    if (!owner) return;
    setBusy(true);
    const revision = editVersion.current;
    try {
      const words = wordCount(body);
      if (
        (task.min_words && words < task.min_words) ||
        (task.max_words && words > task.max_words)
      )
        throw Error(
          `Use ${task.min_words ?? 0}${task.max_words ? "–" + task.max_words : "+"} words before saving.`,
        );
      const scope = accountScope();
      await submitWriting(task.id, body);
      scope.assert();
      if (revision === editVersion.current) {
        await writeCache(owner, key, { body, dirty: false });
        changed.current = false;
        setStatus("Saved to your account · Unassessed.");
      } else setStatus("Response saved; newer edits are still a device draft.");
      await load(true);
    } catch (e) {
      setStatus(message(e));
    } finally {
      if (live.current) setBusy(false);
    }
  };
  return (
    <Page>
      <Eyebrow>
        {task.kind.toUpperCase()} ·{" "}
        {task.position === 1 ? "FIRST RESPONSE" : "REVISE AND TRANSFER"}
      </Eyebrow>
      <T heading>
        {task.kind === "writing"
          ? "Let your ideas take shape."
          : "Find your French voice."}
      </T>
      <Card>
        <T selectable>{task.prompt}</T>
        <T style={s.small}>
          {task.min_words
            ? `Target: ${task.min_words}${task.max_words ? "–" + task.max_words : "+"} words.`
            : task.min_sentences
              ? `Target: ${task.min_sentences}–${task.max_sentences} sentences.`
              : ""}
          {task.target_seconds
            ? ` Speaking target: ${task.target_seconds} seconds.`
            : ""}
        </T>
        <Disclosure title="example opening · not a full model answer">
          <T selectable>{task.model_response}</T>
        </Disclosure>
      </Card>
      {task.kind === "writing" ? (
        <>
          <Input
            accessibilityLabel="Your French task response"
            multiline
            maxLength={20000}
            editable={ready}
            value={body}
            onChangeText={edit}
            placeholder="Écrivez votre réponse ici…"
          />
          <T style={s.small}>
            {wordCount(body)} words · Maximum 20,000 characters
          </T>
          <Button
            title={busy ? "Saving…" : "Save response to my account"}
            disabled={busy || !body.trim() || !ready}
            onPress={() => void save()}
          />
        </>
      ) : (
        <Recording
          taskId={task.id}
          targetSeconds={task.target_seconds ?? 120}
          onSaved={() => void load(true)}
        />
      )}
      <T accessibilityLiveRegion="polite">{status}</T>
      <Card style={{ backgroundColor: c.tip }}>
        <T style={s.title}>Self-review checklist</T>
        {task.rubric.criteria.map((r, i) => (
          <T key={i}>
            {r.name}: {r.description}
          </T>
        ))}
        <T style={s.small}>Saving does not generate an AI or teacher grade.</T>
      </Card>
      <T style={s.title}>Recent saved responses</T>
      {history.map((h) => (
        <Card key={h.id}>
          <T>{new Date(h.created_at).toLocaleString()} · Saved, unassessed</T>
          <Disclosure title="saved response">
            {h.body ? (
              <T selectable>{h.body}</T>
            ) : h.audio_path ? (
              <PrivatePlayback path={h.audio_path} />
            ) : (
              <T>No recording available.</T>
            )}
          </Disclosure>
        </Card>
      ))}
      {more && (
        <Button
          secondary
          title="Load more responses"
          onPress={() => void load().catch((e) => setStatus(message(e)))}
        />
      )}
      <Disclaimer />
    </Page>
  );
}
