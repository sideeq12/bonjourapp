export type UUID = string;
export type Plan = {
  name: string;
  exam: string;
  examDate: string | null;
  level: string;
  target: string;
  daily: string;
};
export type Choice = { id: string; text: string };
export type Module = {
  id: UUID;
  position: number;
  title: string;
  description: string;
  stage: string;
  estimated_minutes: number;
  content_version: number;
  pass_percent: number;
};
export type Prerequisite = { module_id: UUID; prerequisite_id: UUID };
export type LessonBlock = {
  type: string;
  text?: string;
  instructions?: string;
  model_opening?: string;
  items?: (
    { sentence: string; explanation: string; transfer: string } | string
  )[];
  checklist?: string[];
  language?: string;
};
export type Lesson = {
  id: UUID;
  module_id: UUID;
  position: number;
  title: string;
  objectives: string[];
  blocks: LessonBlock[];
  content_version: number;
};
export type Task = {
  id: UUID;
  module_id: UUID;
  position: number;
  kind: "writing" | "speaking";
  title: string;
  prompt: string;
  min_words: number | null;
  max_words: number | null;
  min_sentences: number | null;
  max_sentences: number | null;
  target_seconds: number | null;
  support: Record<string, unknown>;
  model_response: string;
  rubric: { criteria: { name: string; description: string }[] };
};
export type Progress = {
  module_id: UUID;
  best_score: number;
  passed_at: string | null;
  last_attempt_id: UUID;
};
export type Studied = {
  lesson_id: UUID;
  bj_lessons: { module_id: UUID } | null;
  pending?: boolean;
};
export type QuizMeta = {
  id: UUID;
  module_id: UUID;
  status: "in_progress" | "submitted";
  score: number | null;
  passed: boolean | null;
  started_at: string;
  submitted_at: string | null;
  question_count: number;
};
export type QuizItem = {
  question_id: UUID;
  position: number;
  prompt: string;
  stimulus: string | null;
  listening_text: string | null;
  audio_url: string | null;
  choices: Choice[];
  skill: string;
};
export type QuizAnswer = { question_id: UUID; option_id: string };
export type Correction = QuizAnswer & {
  correct_option_id: string;
  is_correct: boolean;
  explanation: string;
};
export type QuizResult = {
  attempt_id: UUID;
  score: number;
  total: number;
  passed: boolean;
};
export type Quiz = {
  id: UUID;
  module_id: UUID;
  items: QuizItem[];
  answers: QuizAnswer[];
  index: number;
  dirty: boolean;
  result?: QuizResult;
  review?: Correction[];
};
export type Submission = {
  id: UUID;
  task_id: UUID;
  status: string;
  body?: string | null;
  audio_path?: string | null;
  created_at: string;
};
export type MockStage =
  | "reading"
  | "writing_ready"
  | "writing"
  | "writing_a"
  | "writing_b"
  | "completed";
export type MockItem = {
  id: UUID;
  title: string;
  passage: string;
  prompt: string;
  choices: Choice[];
};
export type MockTask = {
  id: string;
  title: string;
  prompt: string;
  min_words: number;
  max_words: number | null;
  documents?: { title: string; text: string }[];
};
export type MockPaper = {
  id: string;
  exam: string;
  title: string;
  reading_count: number;
  review_status: string;
};
export type MockAttempt = {
  id: UUID;
  paper_id: string;
  exam: string;
  stage: MockStage;
  started_at: string;
  completed_at: string | null;
  deadline: string | null;
  revision: number;
  reading_items: MockItem[];
  writing_tasks: MockTask[];
  reading_answers: Record<string, string>;
  writing_answers: Record<string, string>;
  flags: string[];
  reading_score: number | null;
  reading_review:
    | {
        question_id: UUID;
        correct_option_id: string;
        explanation: string;
        is_correct: boolean;
      }[]
    | null;
  writing_summary:
    | {
        task_id: string;
        words: number;
        within_range: boolean;
        status: string;
      }[]
    | null;
};
export type MockResponse = { attempt: MockAttempt; server_now: string };
export type AsyncStatus =
  | "idle"
  | "loading"
  | "ready"
  | "saving"
  | "saved"
  | "offline"
  | "expired"
  | "error";
