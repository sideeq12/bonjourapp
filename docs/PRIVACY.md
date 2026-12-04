# Bonjour privacy

Updated December 3, 2026.

Bonjour uses your account email and authentication-provider identity to sign you in. Your study-plan preferences, studied lessons, quiz attempts, writing submissions and mock-exam responses are stored in the Bonjour Supabase project so they can sync between devices and the web app. Quizzes and mock reading responses are graded by the server. Practice results are not official certifications.

Session credentials are stored using native secure storage. Drafts and cached learning data are kept on the device and scoped to the signed-in account. Signing out clears private device caches and unsynced account drafts. Guest plans and guest samples remain on the device. Device backups and uninstall behavior depend on the operating system.

Microphone access is requested when you choose to record. Temporary recordings remain local unless you explicitly consent to upload. Uploaded recordings are stored privately in Supabase; playback uses expiring links. Bonjour does not send recordings or writing to an AI provider and does not include advertising or analytics SDKs.

Use Account → Delete account to request permanent deletion of your account and owned recordings. Recent authentication and explicit confirmation are required. Apple-connected accounts must reconnect with Apple so authorization can be revoked. The app reports success only after the backend confirms deletion; if it reports a failure, retry or contact support. Server account deletion must be deployed for this feature to function.

For privacy questions or deletion assistance, open a [support issue](https://github.com/sideeq12/bonjourapp/issues). Do not post passwords, private recordings or sensitive personal information in public issues.
