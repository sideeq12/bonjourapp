import { exams } from "./content/exams";
import React, { useState, useCallback } from "react";
import {
  View,
  TextInput,
  Pressable,
  Alert,
  Switch,
  Linking,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useFocusEffect } from "@react-navigation/native";
import {
  BookOpen,
  Headphones,
  Pencil,
  Mic,
  ArrowUpRight,
  Lock,
  Check,
  Target,
  Clock,
  CheckCircle2,
} from "lucide-react-native";
import { T, Card, Button, Page, Eyebrow, Bar, c, s } from "./ui/theme";
import { useBonjour } from "./state";
import {
  completed,
  unlocked,
  study,
  begin,
  check,
  advance,
  type Profile,
} from "./domain/learning";
import { quizQuestions } from "./content/curriculum";
import { lessonContent } from "./content/lessons";
import { say, stopSpeech } from "./services/speech";
import { Recording } from "./speaking";
import { reading, listening, writing, speaking } from "./content/practice";
const titles = [
  "Your first French conversation",
  "Everyday actions, one and many",
];
const lessons = [
  ["Five useful words", "Five greetings and farewells", "Count from 1 to 10"],
  ["Five everyday verbs", "Singular and plural nouns", "From “I” to “we”"],
];
const skills = ["Reading", "Listening", "Writing", "Speaking"];
const icons = [BookOpen, Headphones, Pencil, Mic];
const pastels = [c.reading, c.listening, c.writing, c.speaking];
function Skills({ navigation, exam }: any) {
  return (
    <View style={{ gap: 12 }}>
      {skills.map((name, i) => {
        const Icon = icons[i];
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={`Practice ${name}`}
            onPress={() => navigation.navigate("Skill", { skill: name, exam })}
          >
            <Card style={s.row}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 11,
                  backgroundColor: pastels[i],
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon color={c.green} size={24} accessible={false} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={s.title}>{name}</T>
                <T style={s.small}>
                  {
                    [
                      "Discover everyday French",
                      "Listen for the details",
                      "Let your ideas take shape",
                      "Find your French voice",
                    ][i]
                  }
                </T>
              </View>
              <ArrowUpRight size={20} color={c.green} accessible={false} />
            </Card>
          </Pressable>
        );
      })}
    </View>
  );
}
function ModuleCard({
  id,
  navigation,
  practice = false,
  highlight = false,
}: any) {
  const { state, update } = useBonjour(),
    m = state.modules[id],
    open = unlocked(state, id);
  return (
    <Card style={highlight && { borderColor: c.green, borderWidth: 2 }}>
      <Eyebrow>MODULE {id} · BEGINNER</Eyebrow>
      <T style={s.title}>{titles[id - 1]}</T>
      <T style={s.small}>
        {id === 1
          ? "Five words. Five greetings. Ten numbers. Your first small step into French."
          : "Learn five everyday verbs, turn singular nouns into plurals, and move from “I” to “we”."}
      </T>
      <View style={s.row}>
        {open ? (
          <CheckCircle2 size={18} color={c.green} />
        ) : (
          <Lock size={18} color={c.muted} />
        )}
        <T style={s.small}>
          {!open
            ? "Locked"
            : completed(m)
              ? "Module completed"
              : m.lessons.length === 3
                ? "Ready for the quiz"
                : `${m.lessons.length} of 3 lessons studied`}
        </T>
      </View>
      <Bar value={m.lessons.length} label={`Module ${id} lessons studied`} />
      {m.best !== null && (
        <T style={s.small}>
          Best quiz: {m.best}/20 · Latest: {m.latest}/20
        </T>
      )}
      {!open ? (
        <>
          <T style={s.small}>
            Study all three Module 1 lessons and score at least 16/20 in
            Practice to unlock.
          </T>
          <Button
            secondary
            title="Continue Module 1"
            onPress={() =>
              navigation.navigate("Lesson", {
                id: 1,
                lesson:
                  state.modules[1].lessons.length === 3
                    ? 0
                    : state.modules[1].lessons.length,
              })
            }
          />
        </>
      ) : practice && m.lessons.length === 3 ? (
        <Button
          title={
            m.active
              ? "Resume quiz"
              : m.best !== null
                ? "Retake quiz"
                : "Start 20-question quiz"
          }
          onPress={() => {
            update((x) => begin(x, id));
            navigation.navigate("Quiz", { id });
          }}
        />
      ) : (
        <>
          <Button
            title={
              m.lessons.length === 3
                ? "Review lessons"
                : m.lessons.length
                  ? "Continue learning"
                  : "Start learning"
            }
            onPress={() =>
              navigation.navigate("Lesson", {
                id,
                lesson: [0, 1, 2].find((i) => !m.lessons.includes(i)) ?? 0,
              })
            }
          />
          {practice && (
            <T style={s.small}>Study all three lessons before the quiz.</T>
          )}
        </>
      )}
    </Card>
  );
}
export function Home({ navigation }: any) {
  const { state } = useBonjour(),
    p = state.profile!;
  const studied = Object.values(state.modules).reduce(
    (n, m) => n + m.lessons.length,
    0,
  );
  return (
    <Page>
      <Eyebrow>LET’S MAKE PROGRESS</Eyebrow>
      <View>
        <T heading>Bonjour, {p.name}.</T>
        <T style={{ color: c.muted }}>
          Your next chapter starts with a little French.
        </T>
      </View>
      <Card
        style={{
          backgroundColor: c.hero,
          borderColor: c.hero,
          padding: 24,
          borderRadius: 16,
          gap: 16,
        }}
      >
        <Eyebrow light>YOUR DAILY DOSE OF FRENCH</Eyebrow>
        <T heading style={{ color: c.surface, fontSize: 30, lineHeight: 39 }}>
          A little practice.{"\n"}A big next chapter.
        </T>
        <T style={{ color: c.heroText }}>
          Build your confidence for {p.exam}, one focused session at a time.
        </T>
        <Button
          title="Start today’s practice"
          onPress={() => navigation.navigate("Practice")}
        />
      </Card>
      <View style={{ gap: 12 }}>
        {[
          [Target, p.target, "Your target"],
          [CheckCircle2, `${studied} of 6 lessons`, "Studied on this device"],
          [Clock, p.daily, "Daily commitment"],
        ].map(([Icon, value, label]: any) => (
          <View key={label} style={s.row}>
            <Icon size={20} color={c.green} />
            <T style={{ flex: 1 }}>{value}</T>
            <T style={s.small}>{label}</T>
          </View>
        ))}
      </View>
      <T style={s.title}>Your next small step</T>
      <ModuleCard
        id={completed(state.modules[1]) ? 2 : 1}
        navigation={navigation}
      />
      <T style={s.title}>Four skills. One confident you.</T>
      <Skills navigation={navigation} />
      <Card style={{ backgroundColor: c.tip }}>
        <Eyebrow>LE PETIT CONSEIL</Eyebrow>
        <T>
          Read a short French text aloud today. It’s a small way to practice two
          skills at once.
        </T>
      </Card>
    </Page>
  );
}
export function Learn({ navigation }: any) {
  return (
    <Page>
      <Eyebrow>ONE SMALL STEP AT A TIME</Eyebrow>
      <T heading>Your French starts here.</T>
      <T style={s.small}>Learn something useful, then put it into practice.</T>
      {[1, 2].map((id) => (
        <ModuleCard key={id} id={id} navigation={navigation} />
      ))}
    </Page>
  );
}
export function Practice({ navigation, route }: any) {
  return (
    <Page>
      <Eyebrow>YOUR PRACTICE STUDIO</Eyebrow>
      <T heading>Make French feel familiar.</T>
      {[1, 2].map((id) => (
        <ModuleCard
          key={id}
          id={id}
          navigation={navigation}
          practice
          highlight={route.params?.highlight === id}
        />
      ))}
      <T style={s.title}>Choose a skill</T>
      <T style={s.small}>
        {route.params?.exam ?? "Your study plan"} · Learning samples
      </T>
      <Skills navigation={navigation} exam={route.params?.exam} />
    </Page>
  );
}
export function Lesson({ navigation, route }: any) {
  const { state, update } = useBonjour(),
    { id, lesson } = route.params;
  const [audio, setAudio] = useState("Listen, then try it aloud.");
  useFocusEffect(useCallback(() => () => stopSpeech(), []));
  if (!unlocked(state, id))
    return (
      <Page>
        <T heading>Continue Module 1 first.</T>
        <Button
          title="Back to Learn"
          onPress={() => navigation.navigate("Learn")}
        />
      </Page>
    );
  const { rows, intro, tip } = lessonContent(id, lesson);
  return (
    <Page resetKey={`${id}-${lesson}`}>
      <Eyebrow>
        MODULE {id} · LESSON {lesson + 1} OF 3{" "}
        {state.modules[id].lessons.includes(lesson) ? "· STUDIED" : ""}
      </Eyebrow>
      <T heading>{lessons[id - 1][lesson]}</T>
      <T>{intro}</T>
      {rows.map((r, i) => (
        <Card key={i}>
          <T style={s.title}>{r[0]}</T>
          <T>{r[1]}</T>
          {r[2] && <T>{r[2]}</T>}
          {r[3] && <T style={s.small}>{r[3]}</T>}
          <Button
            secondary
            title={`Listen: ${r[0]}`}
            onPress={() =>
              void say(
                r[2] && id === 2 ? r[0] + ". " + r[2] : r[0],
                state.audio,
                setAudio,
              )
            }
          />
        </Card>
      ))}
      <T accessibilityLiveRegion="polite" style={s.small}>
        {audio}
      </T>
      <Button secondary title="Stop audio" onPress={stopSpeech} />
      <Card style={{ backgroundColor: c.tip }}>
        <T>{tip}</T>
      </Card>
      {lesson > 0 && (
        <Button
          secondary
          title="Previous lesson"
          onPress={() => navigation.setParams({ lesson: lesson - 1 })}
        />
      )}
      <Button
        title={
          lesson === 2
            ? "Finish lesson & go to Practice"
            : "Mark studied & continue"
        }
        onPress={() => {
          stopSpeech();
          update((x) => study(x, id, lesson));
          if (lesson < 2) navigation.setParams({ lesson: lesson + 1 });
          else {
            navigation.popToTop();
            navigation.navigate("Tabs", {
              screen: "Practice",
              params: { highlight: id },
            });
          }
        }}
      />
    </Page>
  );
}
export function Quiz({ route, navigation }: any) {
  const { state, update } = useBonjour(),
    id = route.params.id,
    m = state.modules[id],
    a = m.active;
  const [pending, setPending] = useState<string | null>(null);
  if (!unlocked(state, id) || m.lessons.length !== 3)
    return (
      <Page>
        <T>Study the prerequisite lessons first.</T>
      </Page>
    );
  if (!a) {
    const result = m.history.at(-1);
    return (
      <Page>
        <Eyebrow>MODULE {id} · RESULTS</Eyebrow>
        <T heading>
          {(m.latest ?? 0) >= 16 ? "Bien joué!" : "Every small step counts."}
        </T>
        <T heading style={{ fontSize: 48, lineHeight: 60 }}>
          {m.latest}/20
        </T>
        <T>Best score: {m.best}/20. Passing score: 16/20.</T>
        {id === 1 && completed(m) && (
          <Button
            title="Start Module 2"
            onPress={() => navigation.replace("Lesson", { id: 2, lesson: 0 })}
          />
        )}
        <Button
          title="Try quiz again"
          onPress={() => {
            setPending(null);
            update((x) => begin(x, id));
          }}
        />
        {result &&
          quizQuestions(id).map(
            (q, i) =>
              result.answers[i] !== q.correct && (
                <Card key={i}>
                  <T style={s.title}>{q.prompt}</T>
                  <T>Your answer: {result.answers[i]}</T>
                  <T>{q.explanation}</T>
                </Card>
              ),
          )}
        <Button
          secondary
          title="Back to Practice"
          onPress={() => navigation.goBack()}
        />
      </Page>
    );
  }
  const q = quizQuestions(id)[a.index],
    answer = a.answers[a.index],
    checked = answer !== null;
  return (
    <Page resetKey={a.index}>
      <Eyebrow>
        MODULE {id} · QUESTION {a.index + 1} OF 20
      </Eyebrow>
      <Bar
        value={a.answers.filter((x) => x !== null).length}
        total={20}
        label="Checked quiz answers"
      />
      <T heading>{q.prompt}</T>
      {q.options.map((option) => (
        <Button
          key={option}
          secondary
          selected={(checked ? answer : pending) === option}
          disabled={checked}
          title={`${(checked ? answer : pending) === option ? "Selected · " : ""}${option}`}
          onPress={() => setPending(option)}
        />
      ))}
      {checked && (
        <Card
          style={{
            backgroundColor: answer === q.correct ? c.positive : c.wrong,
          }}
        >
          <T style={s.title}>
            {answer === q.correct ? "Correct!" : "Let’s learn from this one."}
          </T>
          <T>{q.explanation}</T>
        </Card>
      )}
      <Button
        title={
          checked
            ? a.index === 19
              ? "See my results"
              : "Next question"
            : "Check answer"
        }
        disabled={!checked && !pending}
        onPress={() => {
          if (checked) {
            update((x) => advance(x, id));
            setPending(null);
          } else if (pending) update((x) => check(x, id, pending));
        }}
      />
      <T style={s.small}>
        Checked answers are saved on this device. You can leave and resume from
        Practice.
      </T>
    </Page>
  );
}
export function Skill({ route }: any) {
  const { state, update } = useBonjour(),
    skill = route.params.skill,
    exam = route.params.exam ?? state.profile!.exam,
    tef = exam === "TEF Canada";
  const [selected, setSelected] = useState(-1),
    [checked, setChecked] = useState(false),
    [transcript, setTranscript] = useState(false),
    [status, setStatus] = useState(""),
    [message, setMessage] = useState("");
  useFocusEffect(useCallback(() => () => stopSpeech(), []));
  const mark = () =>
    update((x) => ({ ...x, skills: [...new Set([...x.skills, skill])] }));
  const draft = state.drafts[exam] ?? "";
  const words = draft.trim().split(/\s+/).filter(Boolean).length;
  const sample = skill === "Reading" ? reading : listening;
  return (
    <Page>
      <Eyebrow>{skill.toUpperCase()} · LEARNING SAMPLE</Eyebrow>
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
          {skill === "Reading" ? (
            <Card>
              <T>{sample.text}</T>
            </Card>
          ) : (
            <Card>
              <Button
                title="Play announcement"
                onPress={() => void say(sample.text, state.audio, setStatus)}
              />
              <Button secondary title="Stop audio" onPress={stopSpeech} />
              <T accessibilityLiveRegion="polite">{status}</T>
              <Button
                secondary
                title={
                  transcript ? "Hide transcript" : "Show learning transcript"
                }
                onPress={() => setTranscript(!transcript)}
              />
              {transcript && <T>{sample.text}</T>}
            </Card>
          )}
          <T style={s.title}>{sample.question}</T>
          {sample.options.map((o, i) => (
            <Button
              key={o}
              title={`${selected === i ? "Selected · " : ""}${o}`}
              secondary
              selected={selected === i}
              disabled={checked}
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
                <T>
                  {selected === sample.correct
                    ? "Correct!"
                    : "Let’s learn from this one."}
                </T>
                <T>{sample.explanation}</T>
              </Card>
              <Button
                title="Practice again"
                onPress={() => {
                  setChecked(false);
                  setSelected(-1);
                }}
              />
            </>
          ) : (
            <Button
              title="Check my answer"
              disabled={selected < 0}
              onPress={() => {
                setChecked(true);
                mark();
              }}
            />
          )}
        </>
      ) : skill === "Writing" ? (
        <>
          <Card>
            <T>{tef ? writing.tef : writing.tcf}</T>
          </Card>
          <T>{tef ? "Aim for at least 80 words." : "Write 60–120 words."}</T>
          <TextInput
            accessibilityLabel="Your French response"
            multiline
            textAlignVertical="top"
            style={[s.input, { minHeight: 240 }]}
            value={draft}
            onChangeText={(text) =>
              update((x) => ({
                ...x,
                drafts: { ...x.drafts, [exam]: text },
              }))
            }
          />
          <T style={s.small}>{words} words · Draft saved on this device</T>
          <Button
            title="Finish practice"
            onPress={() => {
              if (words < (tef ? 80 : 60) || (!tef && words > 120)) {
                setMessage(
                  tef
                    ? "Aim for at least 80 words."
                    : "Keep your response between 60 and 120 words.",
                );
                return;
              }
              mark();
              setMessage(
                "Practice saved. Review your ideas, agreements, and verb forms.",
              );
            }}
          />
          <T accessibilityLiveRegion="polite">{message}</T>
          <T style={s.small}>
            Answer every part of the prompt, connect your ideas, and check
            agreements and verb forms. No automated language score is provided.
          </T>
        </>
      ) : (
        <>
          <Card>
            <T>{tef ? speaking.tef : speaking.tcf}</T>
          </Card>
          <T>
            {tef
              ? "Practice clear questions and follow-up questions."
              : "Try an introduction, two arguments with examples, and a brief conclusion."}
          </T>
          <Recording onReviewed={mark} />
        </>
      )}
      <T style={s.small}>
        Original practice material. This is a short learning sample, not an
        official exam or full simulation.
      </T>
    </Page>
  );
}
export function Exams({ navigation }: any) {
  return (
    <Page>
      <Eyebrow>KNOW YOUR NEXT CHAPTER</Eyebrow>
      <T heading>Get to know your exam.</T>
      <T>
        Choose guided practice at your own pace. Full exam simulations are not
        included.
      </T>
      {exams.map((exam) => (
        <Card key={exam.name}>
          <T style={s.title}>{exam.name}</T>
          <T>{exam.text}</T>
          <T style={s.small}>
            Learning mode offers retries, explanations, and listening
            transcripts. Exam constraints differ.
          </T>
          <Button
            secondary
            title="Read official provider guide"
            onPress={() =>
              void Linking.openURL(exam.url).catch(() =>
                Alert.alert(
                  "Could not open guide",
                  "Connect to the internet and try again.",
                ),
              )
            }
          />
          <Button
            title={`Practice ${exam.name} samples`}
            onPress={() => navigation.navigate("Practice", { exam: exam.name })}
          />
        </Card>
      ))}
      <T style={s.small}>
        Bonjour is independent of official TCF and TEF providers. No guaranteed
        results or official certification. Format references checked November
        29, 2026.
      </T>
    </Page>
  );
}
export function Progress({ navigation }: any) {
  const { state } = useBonjour();
  return (
    <Page>
      <Eyebrow>EVERY SMALL STEP COUNTS</Eyebrow>
      <T heading>Look how far you’ve come.</T>
      <Card>
        <T style={s.title}>
          {Object.values(state.modules).filter(completed).length} of 2 modules
          completed
        </T>
        <T>
          {Object.values(state.modules).reduce(
            (n, m) => n + m.lessons.length,
            0,
          )}{" "}
          of 6 lessons studied
        </T>
        <T style={s.small}>
          A module is complete after all three lessons and a quiz score of at
          least 16/20.
        </T>
      </Card>
      {[1, 2].map((id) => (
        <View key={id} style={{ gap: 12 }}>
          <ModuleCard id={id} navigation={navigation} />
          {state.modules[id].active && (
            <T>
              Saved quiz:{" "}
              {
                state.modules[id].active!.answers.filter((x) => x !== null)
                  .length
              }
              /20 checked
            </T>
          )}
          {state.modules[id].history.map((a, i) => (
            <Card key={a.id + i}>
              <T>
                Module {id} · Attempt {i + 1}: {a.score}/20
              </T>
              <T style={s.small}>
                {new Date(a.completedAt!).toLocaleDateString()}
              </T>
              {quizQuestions(id).map(
                (q, j) =>
                  a.answers[j] !== q.correct && (
                    <View key={j}>
                      <T>{q.prompt}</T>
                      <T style={s.small}>
                        Your answer: {a.answers[j]} · {q.explanation}
                      </T>
                    </View>
                  ),
              )}
            </Card>
          ))}
        </View>
      ))}
      <Card>
        <T style={s.title}>Skills practiced</T>
        <T>
          {state.skills.length
            ? state.skills.join(" · ")
            : "Your first practice is waiting."}
        </T>
        <T style={s.small}>
          A skill is recorded when you check a sample answer, finish writing, or
          complete a speaking self-review.
        </T>
      </Card>
      <T style={s.small}>
        Progress and drafts stay on this device. Account synchronization is not
        available.
      </T>
    </Page>
  );
}
const questions = [
  {
    title: "First, what should we call you?",
    key: "name",
    sub: "Let’s make this learning space yours.",
  },
  {
    title: "Which exam is your next chapter?",
    key: "exam",
    sub: "We’ll tailor your practice to its format.",
    options: ["TCF Canada", "TEF Canada"],
  },
  {
    title: "When is your exam?",
    key: "examDate",
    sub: "Choose a date or let us know you haven’t booked yet.",
  },
  {
    title: "Where are you with French?",
    key: "level",
    sub: "This is your own estimate, not a placement assessment.",
    options: [
      "Just starting · A1–A2",
      "Building confidence · B1",
      "Getting exam-ready · B2+",
    ],
  },
  {
    title: "What are you working toward?",
    key: "target",
    sub: "You can change your goal at any time.",
    options: ["NCLC 5", "NCLC 7", "NCLC 9", "Still exploring"],
  },
  {
    title: "How much time can you make each day?",
    key: "daily",
    sub: "A small habit is a great place to start.",
    options: ["15 minutes", "30 minutes", "60 minutes"],
  },
];
export function Onboarding({ navigation }: any) {
  const { state, update } = useBonjour();
  const [answers, setAnswers] = useState<Partial<Profile>>(state.profile ?? {}),
    [step, setStep] = useState(0),
    [picker, setPicker] = useState(false);
  const q = questions[step],
    value = answers[q.key as keyof Profile];
  const set = (v: any) => setAnswers((x) => ({ ...x, [q.key]: v }));
  return (
    <Page resetKey={step}>
      <T heading style={{ fontFamily: "Manrope_800ExtraBold" }}>
        bonjour<T style={{ color: c.dot, fontSize: 30 }}>.</T>
      </T>
      <Bar value={step + 1} total={6} label="Study plan setup" />
      <Eyebrow>A PLAN THAT FEELS LIKE YOU · {step + 1} OF 6</Eyebrow>
      <T heading style={{ fontSize: 30, lineHeight: 40 }}>
        {q.title}
      </T>
      <T>{q.sub}</T>
      {q.key === "name" ? (
        <TextInput
          accessibilityLabel="Preferred name"
          placeholder="Your first name"
          placeholderTextColor={c.muted}
          maxLength={40}
          style={s.input}
          value={answers.name ?? ""}
          onChangeText={set}
          autoCapitalize="words"
        />
      ) : q.key === "examDate" ? (
        <>
          <Button
            secondary
            selected={typeof value === "string"}
            title={
              typeof value === "string"
                ? new Date(value).toLocaleDateString()
                : "Choose an exam date"
            }
            onPress={() => setPicker(true)}
          />
          {picker && (
            <DateTimePicker
              value={typeof value === "string" ? new Date(value) : new Date()}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(e, date) => {
                if (Platform.OS !== "ios") setPicker(false);
                if (e.type !== "dismissed" && date) set(date.toISOString());
              }}
            />
          )}
          {picker && Platform.OS === "ios" && (
            <Button
              title="Use this date"
              onPress={() => {
                if (typeof value !== "string") set(new Date().toISOString());
                setPicker(false);
              }}
            />
          )}
          <Button
            secondary
            selected={value === null}
            title={`${value === null ? "Selected · " : ""}I haven’t booked yet`}
            onPress={() => {
              set(null);
              setPicker(false);
            }}
          />
        </>
      ) : (
        q.options?.map((option) => (
          <Button
            key={option}
            secondary
            selected={value === option}
            title={`${value === option ? "Selected · " : ""}${option}`}
            onPress={() => set(option)}
          />
        ))
      )}
      <Button
        title={step === 5 ? "Let’s begin" : "Continue"}
        disabled={q.key === "examDate" ? value === undefined : !value?.trim()}
        onPress={() => {
          setPicker(false);
          if (step < 5) setStep(step + 1);
          else {
            update((x) => ({ ...x, profile: answers as Profile }));
            if (navigation.canGoBack()) navigation.goBack();
          }
        }}
      />
      {step > 0 && (
        <Button
          secondary
          title="Back"
          onPress={() => {
            setPicker(false);
            setStep(step - 1);
          }}
        />
      )}
    </Page>
  );
}
export function Settings({ navigation }: any) {
  const { state, update } = useBonjour();
  return (
    <Page>
      <T heading>My study plan</T>
      <Card>
        <T style={s.title}>{state.profile?.name}</T>
        <T>
          {state.profile?.exam} · {state.profile?.target}
        </T>
        <T>{state.profile?.daily} each day</T>
        <T>
          {state.profile?.examDate
            ? new Date(state.profile.examDate).toLocaleDateString()
            : "Exam not booked yet"}
        </T>
        <Button
          title="Edit study plan"
          onPress={() => navigation.navigate("Onboarding")}
        />
      </Card>
      <Card>
        <View style={s.row}>
          <T style={{ flex: 1 }}>Learning audio</T>
          <Switch
            accessibilityLabel="Enable learning audio"
            value={state.audio}
            onValueChange={(audio) => {
              stopSpeech();
              update((x) => ({ ...x, audio }));
            }}
          />
        </View>
        <T style={s.small}>
          Native French text-to-speech uses installed device voices. Offline
          availability depends on your voice downloads.
        </T>
      </Card>
      <Card>
        <T style={s.title}>Accessibility</T>
        <T>
          Bonjour follows your device text size and uses native screen
          transitions and controls. VoiceOver and TalkBack can read the lessons
          and quiz options.
        </T>
        <Button
          secondary
          title="Open device settings"
          onPress={() => void Linking.openSettings()}
        />
      </Card>
      <Card>
        <T style={s.title}>Your data stays here</T>
        <T>
          Lessons, checked quiz answers, results, and writing drafts are saved
          on this device. No account, analytics, AI scoring, or automatic
          recording uploads.
        </T>
        <T style={s.small}>
          Speaking recordings are temporary local files, deleted when you leave
          speaking practice or select Delete. Device backups are controlled by
          your operating system.
        </T>
        <Button
          secondary
          title="Reset local learning data"
          onPress={() =>
            Alert.alert(
              "Reset Bonjour?",
              "This removes your study plan, lessons, quizzes, and writing drafts from this device.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Reset data",
                  style: "destructive",
                  onPress: () => {
                    stopSpeech();
                    update(() => requireInitial());
                  },
                },
              ],
            )
          }
        />
      </Card>
      <Card>
        <T style={s.title}>About Bonjour</T>
        <T>A little practice. A big next chapter.</T>
        <T style={s.small}>
          Independent preparation for adults learning French. Not affiliated
          with official TCF or TEF providers. Practice feedback is not an
          official exam score.
        </T>
      </Card>
    </Page>
  );
}
import { initialState as requireInitial } from "./domain/learning";
