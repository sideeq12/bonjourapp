# Native service contracts

`src/cloud/models.ts` defines the native types; `repository.ts` is the only curriculum/data access layer. Public catalogue reads use the public client. Private operations capture the current account epoch and a client whose access token cannot change to a different account during an in-flight request. Results assert that epoch before changing state.

| Operation | Existing backend contract |
| --- | --- |
| Plan | `bj_profiles.settings` upsert for the authenticated `user_id`; only name, exam, examDate, level, target, daily |
| Catalogue | `bj_modules`, `bj_module_prerequisites` ordered by server position |
| Module | `bj_lessons`, `bj_tasks` filtered by module; lesson blocks rendered by type |
| Studied lesson | `bj_mark_lesson_studied(p_lesson)`; offline pending items retry before quizzes |
| Start/resume quiz | `bj_start_quiz(p_module)` returns UUID; read ordered `bj_attempt_items` and `bj_quiz_drafts` |
| Save quiz | `bj_save_quiz_draft(p_attempt,p_answers)`; answers are `{question_id,option_id}` |
| Submit quiz | `bj_submit_quiz(p_attempt,p_answers)`; result `{attempt_id,score,total,passed}`; then `bj_attempt_answers` corrections |
| Production task | `bj_submit_task(p_task,p_body,p_audio_path)`; maximum body 20,000 characters |
| Recording | `bonjour-recordings/<user UUID>/<random UUID>.m4a`, audio/mp4, maximum 10 MB; upload then task RPC, cleanup if registration fails |
| Playback | Private signed URL valid for 60 seconds, generated on demand; never persisted |
| Mocks | `bj_mock_action(p_action,p_attempt,p_paper,p_payload)` returns `{attempt,server_now}` |

Mock actions are `start`, `read`, `save`, `finish_reading`, `start_writing`, `finish_writing_a`, `finish_writing`. Mutations send the current stage and revision. Module quiz items use `question_id`; mock reading items use `id`. Those types are deliberately separate.

Mock stages are reading → writing_ready → writing (TCF), or writing_a → writing_b (TEF), then completed. Only the server advances authoritative stages and grades reading. Server timestamps anchor a monotonic display clock. The engine serializes requests, preserves changes made during saves, freezes editing at deadlines or foreground reconciliation, and retains missed/contested local work separately as recovery copies. Closed TEF sections are excluded from outgoing edit payloads.

Account dashboards read server module progress, lesson progress and submitted attempts. Best score and persisted `passed_at` are displayed as returned; the app does not write scores or derive unlocks from displayed percentages. RLS and RPC authorization remain authoritative.

The two new Edge Functions are additive. `native-apple-authorize` verifies the caller and Apple subject before encrypting a revocation refresh token. `delete-account` accepts only explicit confirmation, verifies the caller and recent sign-in, handles Apple revocation, removes the caller’s private objects, then deletes that Auth user. Neither accepts a target user ID. Privileged credentials stay on the server.

Authentication and new attempts, grading, upload, sync and timed transitions require connectivity. Cached catalogue/lessons, editor drafts and already opened quiz choices can remain usable offline. A local save is not a server submission. Backend rate-limit and permission errors are displayed without fabricating results.
