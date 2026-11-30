// Intentionally unconfigured. Implement with a consent-aware backend, never permanent client secrets.
export interface FutureFeedbackService {
  writing(text: string): Promise<{ feedback: string }>;
  speaking(localUri: string, consent: boolean): Promise<{ feedback: string }>;
}

export interface FutureRolePlayService {
  // Credentials must be short lived and minted by a backend after consent and quota checks.
  start(
    consentToAudioUpload: boolean,
  ): Promise<{ sessionToken: string; expiresAt: string }>;
  end(): Promise<void>;
}
export interface FutureReviewService {
  recommend(
    completedLessonIds: string[],
    missedQuestionIds: string[],
  ): Promise<{ lessonIds: string[] }>;
}
