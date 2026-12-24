# Sprechklar interface

Lead with one achievable speaking task. Keep the goal and primary action visible together. Offer details where they are useful, including role context, optional grammar hints and accessible progress explanations.

## Visual checkpoint

- Today at `/` offers a real lesson start. Each Berlin day rotates the featured lesson within the last practised level (A1 by default). After the learner finishes a session, Today offers another uncompleted scenario in that lesson and links to the report. All scenarios in a lesson share one server-rendered SVG. A2 and B1 lessons reuse the corresponding A1 themes. Practice holds the full catalogue. Today shares its inline setup controls and remembered scenario choices. Create your own starts collapsed. This week counts finished conversations in the Berlin calendar week, with one dot per day and a profile goal of two by default, editable in Settings. Active recurring memory patterns link only to matched, playable grammar topics.
- `/preview/practice` shares the live practice layout and composer. The practice guide offers two optional Essentials for the current lesson. The sample starts mid-conversation, uses predetermined replies and saves no session. Microphone and playback use the same browser speech controls as live practice.
- `/progress` shows completed practice, elapsed minutes, distinct learner word forms and essential phrases. Selecting a calendar day lists the sessions and links to their reports. Expand any frequency group to inspect the expressions.
- `/vocabulary` separates essentials and the learner’s own words from the local A1, A2 and B1 catalogues. Filter by topic, search or usage, then expand an entry for all matching sessions, newest first. Headings show the full collection count even while searching. My words shows 15 entries per page and keeps practice selections across pages. Local level catalogues show 20 per page. Essentials stays grouped by situation.
- `/history` is accessible from the sidebar and shows a newest-first list of ended sessions grouped by Monday in Berlin. Completed means the learner reached goodbye. Speaking time includes active typing, as on Progress. Transcript deletion retains goal counts and completion status. Reports show feedback before the transcript and link quoted examples to the relevant turns.

## Component conventions

- Use the shared page shell, header and UI SDK controls. Compose page sections in feature components and keep styles beside the components in CSS modules. Keep global rules for tokens, typography, resets and shared controls. Prefer native controls for platform preferences.
- Use Source Serif 4 for editorial headings, Geist for dialogue and actions, and Geist Mono sparingly for numerical details. The fonts are served locally.
- Use the shared ink, paper, surface, line and wash tokens. Reserve terracotta for emphasis and sage for positive evidence. Pair colour with labels. Keep graphs operable by touch and keyboard.
- A single sun or moon button switches between light and dark. The first visit follows the system until a choice is saved on this browser. Check both modes on narrow screens and laptops, with long German text, form failures and keyboard navigation.
- Keep sample data separate from learner records. Every recommendation must explain what to practise and, when personalised, why it was chosen.

### Practice

At `/practice`, switch between Lessons and Grammar within a level. Browse by chapter section or grammar group and search grammar by title, ID or German wording. A bookmarked topic takes priority, followed by the first untouched topic and then the first unfinished one. Group counts track topics tried, and row counts track distinct scenarios tried. The selected topic lists every scenario with a direct Start button on the right, or above the list on narrow screens.

Remember stores setup on this device per learner, unit and scenario. Lessons accept up to three manual expressions and offer only reviewed grammar pairings. Choosing “Partner starts” saves a greeting matching the register as the first partner turn without a generation call.

## Welcome scene

Signed-out visitors arrive at `/signin`. Start practising begins Google sign-in directly and returns to Today. Signed-in visitors skip the welcome scene. Signing out returns to the scene. In local single-user mode, visit `/signin` to preview the scene and choose Start practising to open Today. The scene supports pausing and respects reduced motion.

### Browser speech availability

German dictation and playback are independent. Practice prefers installed German voices. If the browser offers only online German voices, the learner can allow the browser’s speech provider to receive playback text for this conversation. Reloading clears permission. Preview and report playback ask for each online replay. With no German voice, the app suggests installing one in device speech settings.

Speech controls use muted icon hints. Dictation checks for an existing download in the background. Downloads and recording start only on request. Playback retries a failed start once, preferring another installed German voice. Online playback still requires permission. Technical failures go to Sentry as fixed codes without speech content.

### Memory

Memory groups patterns by recent use. Struggling covers corrections and examples that still need help, including recurring issues until they meet the improvement threshold. Improving shows independent use. Solid requires the configured consistent streak, even for patterns with no prior mistakes. These display groups leave Progress scoring unchanged. The detail card counts saved examples of the selected pattern across all conversations. Each outcome expands to show its latest examples linked to the exact report turns. Question marks explain how the partner’s preceding wording distinguishes assisted from independent use. Practice links appear when a unique grammar topic matches. Unmatched report corrections remain separate.
