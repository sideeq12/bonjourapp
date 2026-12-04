import React, { useState, useEffect, useRef } from "react";
import { View } from "react-native";
import {
  BookOpen,
  Headphones,
  Pencil,
  Mic,
  ArrowUpRight,
} from "lucide-react-native";
import { Page, T, Card, Button, Eyebrow, c, s } from "../ui/theme";
import {
  Input,
  Speak,
  Disclosure,
  Disclaimer,
  Notice,
  ModuleCard,
} from "./common";
import { Recording } from "./recording";
import { useCloud } from "../cloud/CloudProvider";
import { useAuth } from "../auth/AuthProvider";
import { useBonjour } from "../state";
import { readCache, writeCache } from "../cloud/cache";
import { moduleUnlocked, wordCount } from "../cloud/rules";
import { reading, listening, writing, speaking } from "../content/practice";
import { message } from "../cloud/client";
const names = ["Reading", "Listening", "Writing", "Speaking"],
  icons = [BookOpen, Headphones, Pencil, Mic],
  colors = [c.reading, c.listening, c.writing, c.speaking];
export function Skills({ navigation }: any) {
  return (
    <View style={{ gap: 12 }}>
      {names.map((name, i) => {
        const Icon = icons[i];
        return (
          <Card key={name} style={s.row}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 11,
                backgroundColor: colors[i],
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Icon size={24} color={c.green} accessible={false} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={s.title}>{name}</T>
              <T style={s.small}>Starter sample · Local practice</T>
              <Button
                secondary
                title={`Practice ${name.toLowerCase()}`}
                onPress={() => navigation.navigate("Sample", { skill: name })}
              />
            </View>
          </Card>
        );
      })}
    </View>
  );
}
export function Home({ navigation }: any) {
  const data = useCloud(),
    { session } = useAuth();
  const next =
    data.modules.find(
      (m) =>
        moduleUnlocked(
          m.id,
          session?.user.id ?? null,
          data.prerequisites,
          data.dashboard.progress,
        ) &&
        !data.dashboard.progress.some(
          (p) => p.module_id === m.id && p.passed_at,
        ),
    ) ?? data.modules[0];
  return (
    <Page>
      <Eyebrow>LET’S MAKE PROGRESS</Eyebrow>
      <T heading>Bonjour, {data.plan.name}.</T>
      <T style={s.small}>Your next chapter starts with a little French.</T>
      <Card
        style={{
          backgroundColor: c.hero,
          borderColor: c.hero,
          padding: 24,
          borderRadius: 16,
        }}
      >
        <Eyebrow light>YOUR DAILY DOSE OF FRENCH</Eyebrow>
        <T heading style={{ color: c.surface, fontSize: 30, lineHeight: 40 }}>
          A little practice.{"\n"}A big next chapter.
        </T>
        <T style={{ color: c.heroText }}>
          Build your confidence for {data.plan.exam}, one focused session at a
          time.
        </T>
        <Button
          title="Start today’s practice"
          onPress={() => navigation.navigate("Practice")}
        />
      </Card>
      <Notice />
      <Card>
        <T style={s.title}>{data.plan.target}</T>
        <T style={s.small}>Your target · Self-reported goal</T>
        <T style={s.title}>{data.plan.daily}</T>
        <T style={s.small}>Daily commitment</T>
        {session && (
          <>
            <T style={s.title}>{data.dashboard.quizCount}</T>
            <T style={s.small}>Module quizzes submitted to your account</T>
          </>
        )}
      </Card>
      <T style={s.title}>Your next small step</T>
      {next && <ModuleCard module={next} navigation={navigation} />}
      <T style={s.title}>Four skills. One confident you.</T>
      <Skills navigation={navigation} />
      <Card>
        <T style={s.title}>A message that makes sense</T>
        <T>Writing · Everyday communication</T>
        <Button
          secondary
          title="Try the writing sample"
          onPress={() => navigation.navigate("Sample", { skill: "Writing" })}
        />
      </Card>
      <Card style={{ backgroundColor: c.tip }}>
        <Eyebrow>LE PETIT CONSEIL</Eyebrow>
        <T>
          Read a short French text aloud today. It’s a small way to practice two
          skills at once.
        </T>
      </Card>
      <Disclaimer />
    </Page>
  );
}
export function Practice({ navigation, route }: any) {
  const data = useCloud(),
    { session } = useAuth();
  return (
    <Page>
      <Eyebrow>YOUR PRACTICE STUDIO</Eyebrow>
      <T heading>Make French feel familiar.</T>
      <Notice />
      <T style={s.title}>Module practice</T>
      <T>
        Quizzes, writing tasks and speaking activities follow your lessons. All
        grading and unlocks are verified by the server.
      </T>
      {session ? (
        data.modules
          .filter((m) =>
            moduleUnlocked(
              m.id,
              session.user.id,
              data.prerequisites,
              data.dashboard.progress,
            ),
          )
          .map((m) => (
            <ModuleCard
              key={m.id}
              module={m}
              navigation={navigation}
              practice
            />
          ))
      ) : (
        <Card>
          <Button
            title="Sign in for module practice"
            onPress={() => navigation.navigate("Account")}
          />
        </Card>
      )}
      <T style={s.title}>Starter samples</T>
      <Skills navigation={navigation} />
      <Disclaimer />
    </Page>
  );
}
export function Progress({ navigation }: any) {
  const data = useCloud(),
    { session } = useAuth();
  const started = data.modules.filter(
    (m) =>
      data.dashboard.progress.some((p) => p.module_id === m.id) ||
      data.dashboard.studied.some((p) => p.bj_lessons?.module_id === m.id),
  );
  return (
    <Page>
      <Eyebrow>EVERY SMALL STEP COUNTS</Eyebrow>
      <T heading>Your learning, taking shape.</T>
      <Notice />
      {session ? (
        <>
          <Card>
            <T style={s.title}>
              {data.dashboard.progress.filter((p) => p.passed_at).length}/40
              modules completed
            </T>
            <T>
              {data.dashboard.studied.filter((p) => !p.pending).length} lessons
              studied on your account
            </T>
            <T>
              {data.dashboard.studied.filter((p) => p.pending).length} studied
              lessons waiting to sync
            </T>
            <T>{data.dashboard.quizCount} module quizzes submitted</T>
          </Card>
          {started.length ? (
            started.map((m) => (
              <ModuleCard key={m.id} module={m} navigation={navigation} />
            ))
          ) : (
            <Card>
              <T>Your first lesson is waiting.</T>
              <Button
                title="Explore modules"
                onPress={() => navigation.navigate("Learn")}
              />
            </Card>
          )}
          <T style={s.title}>Recent quiz attempts</T>
          {data.dashboard.attempts.map((a) => (
            <Card key={a.id}>
              <T>{data.modules.find((m) => m.id === a.module_id)?.title}</T>
              <T>
                {a.status === "submitted"
                  ? `${a.score}/${a.question_count} · ${a.passed ? "Passed" : "Review and retry"}`
                  : "Saved active attempt"}
              </T>
              <T style={s.small}>{new Date(a.started_at).toLocaleString()}</T>
              {a.status === "in_progress" && (
                <Button
                  secondary
                  title="Resume quiz"
                  onPress={() =>
                    navigation.navigate("Quiz", { id: a.module_id })
                  }
                />
              )}
            </Card>
          ))}
        </>
      ) : (
        <Card>
          <T>
            Sign in to see your verified account progress. Starter samples and
            earlier local module scores are not account passes.
          </T>
          <Button
            title="Sign in"
            onPress={() => navigation.navigate("Account")}
          />
        </Card>
      )}
      <T style={s.small}>
        Mock history is under Exams. Writing and speaking submissions remain
        unassessed. These milestones are not official exam grades.
      </T>
      <Disclaimer />
    </Page>
  );
}
export function Sample({ route }: any) {
  const { skill } = route.params,
    data = useCloud(),
    auth = useAuth(),
    local = useBonjour();
  const owner = auth.session?.user.id ?? "guest",
    exam = data.plan.exam,
    tef = exam === "TEF Canada";
  const [selected, setSelected] = useState(-1),
    [checked, setChecked] = useState(false),
    [draft, setDraft] = useState(""),
    [notice, setNotice] = useState(""),
    [ready, setReady] = useState(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    void readCache<{ body: string }>(owner, "sample." + exam).then((d) => {
      if (live.current) {
        setDraft(
          d?.body ??
            (owner === "guest" ? (local.state.drafts[exam] ?? "") : ""),
        );
        setReady(true);
      }
    });
    return () => {
      live.current = false;
    };
  }, [owner, exam]);
  const completed = () => {
    void writeCache(owner, "sampleDone." + skill, { completed: true })
      .then(
        () =>
          live.current &&
          setNotice(
            "Sample practice saved on this device. This is not a curriculum pass.",
          ),
      )
      .catch((e) => setNotice(message(e)));
  };
  const sample = skill === "Reading" ? reading : listening;
  return (
    <Page>
      <Eyebrow>
        {skill.toUpperCase()} · {exam.toUpperCase()} · SAMPLE
      </Eyebrow>
      <T heading>
        {
          (
            {
              Reading: "A little reading, a little discovery.",
              Listening: "Listen for the details.",
              Writing: "Let your ideas take shape.",
              Speaking: "Find your French voice.",
            } as any
          )[skill]
        }
      </T>
      {skill === "Reading" || skill === "Listening" ? (
        <>
          <Card>
            {skill === "Reading" ? (
              <T selectable>{sample.text}</T>
            ) : (
              <>
                <Speak text={sample.text} />
                <Disclosure title="learning transcript">
                  <T selectable>{sample.text}</T>
                </Disclosure>
              </>
            )}
          </Card>
          <T style={s.title}>{sample.question}</T>
          {sample.options.map((o, i) => (
            <Button
              key={o}
              secondary
              selected={selected === i}
              disabled={checked}
              title={`${selected === i ? "Selected · " : ""}${o}`}
              onPress={() => setSelected(i)}
            />
          ))}
          {checked ? (
            <>
              <Card
                style={{
                  backgroundColor:
                    selected === sample.correct ? c.positive : c.wrong,
                }}
              >
                <T style={s.title}>
                  {selected === sample.correct
                    ? "Correct!"
                    : "Let’s learn from this one."}
                </T>
                <T>{sample.explanation}</T>
              </Card>
              <Button
                secondary
                title="Try again"
                onPress={() => {
                  setSelected(-1);
                  setChecked(false);
                }}
              />
            </>
          ) : (
            <Button
              title="Check my answer"
              disabled={selected < 0}
              onPress={() => {
                setChecked(true);
                completed();
              }}
            />
          )}
        </>
      ) : skill === "Writing" ? (
        <>
          <Card>
            <T selectable>{tef ? writing.tef : writing.tcf}</T>
          </Card>
          <T>{tef ? "Aim for at least 80 words." : "Write 60–120 words."}</T>
          <Input
            multiline
            accessibilityLabel="Your sample French response"
            value={draft}
            editable={ready}
            onChangeText={(body: string) => {
              setDraft(body);
              void writeCache(owner, "sample." + exam, { body }).catch((e) =>
                setNotice(message(e)),
              );
            }}
            placeholder="Écrivez votre réponse ici…"
          />
          <T style={s.small}>{wordCount(draft)} words · Device draft</T>
          <Button
            title="Finish practice"
            onPress={() => {
              const n = wordCount(draft);
              if (n < (tef ? 80 : 60) || (!tef && n > 120))
                setNotice(
                  tef
                    ? "Aim for at least 80 words."
                    : "Keep your response between 60 and 120 words.",
                );
              else completed();
            }}
          />
          <T>
            Review task completion, connected ideas, agreements, and verb forms.
            No automated language score is provided.
          </T>
        </>
      ) : (
        <>
          <Card>
            <T selectable>{tef ? speaking.tef : speaking.tcf}</T>
          </Card>
          <T>
            {tef
              ? "Ask clear questions and follow-up questions."
              : "Try an introduction, two arguments with examples, and a conclusion."}
          </T>
          <Recording onReviewed={completed} />
        </>
      )}
      <T accessibilityLiveRegion="polite">{notice}</T>
      <T style={s.small}>
        Short original practice. These samples are not full mocks or verified
        module passes.
      </T>
      <Disclaimer />
    </Page>
  );
}
