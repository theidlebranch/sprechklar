# Sprechklar interface

Lead with one achievable speaking task. Keep the goal and primary action visible together. Offer details where they are useful, including role context, optional grammar hints and accessible progress explanations.

## Visual checkpoint

- Today at `/` opens the conversation form. Topic and Talking to accept typed text or editable suggestions. Words and grammar can be collapsed. Enter up to three German expressions on separate lines, and type a grammar focus or choose a level-specific suggestion. Changing levels clears a catalogue selection and preserves custom text. A level alone is enough to start. The weekly strip shows active days and completed conversations against the weekly goal. Saved setups remain available below it.
- `/preview/practice` shares the live practice layout and composer. The practice guide offers two optional Essentials for the current lesson. The sample starts mid-conversation, uses predetermined replies and saves no session. Microphone and playback use the same browser speech controls as live practice.
- `/progress` shows completed practice, elapsed minutes, distinct learner word forms and essential phrases. Selecting a calendar day lists the sessions and links to their reports. Expand any frequency group to inspect the expressions.
- `/vocabulary` separates essentials and the learner’s own words from the local A1, A2 and B1 catalogues. Filter by topic, search or usage, then expand an entry for all matching sessions, newest first. Headings show the full collection count even while searching. My words shows 15 entries per page and keeps practice selections across pages. Local level catalogues show 20 per page. Essentials stays grouped by situation.
- `/history` is accessible from the sidebar and shows a newest-first list of ended sessions grouped by the calendar day they ended in Berlin. Each row shows the end time. Completed means the learner reached goodbye. Speaking time includes active typing, as on Progress. Transcript deletion retains goal counts and completion status. Reports show feedback before the transcript and link quoted examples to the relevant turns.

## Component conventions

- Use the shared page shell, header and UI SDK controls. Compose page sections in feature components and keep styles beside the components in CSS modules. Keep global rules for tokens, typography, resets and shared controls. Prefer native controls for platform preferences.
- Use Source Serif 4 for editorial headings, Geist for dialogue and actions, and Geist Mono sparingly for numerical details. The fonts are served locally.
- Use the shared ink, paper, surface, line and wash tokens. Reserve terracotta for emphasis and sage for positive evidence. Pair colour with labels. Keep graphs operable by touch and keyboard.
- A single sun or moon button switches between light and dark. The first visit follows the system until a choice is saved on this browser. Check both modes on narrow screens and laptops, with long German text, form failures and keyboard navigation.
- Keep sample data separate from learner records. Every recommendation must explain what to practise and, when personalised, why it was chosen.

### Practice

At `/practice`, switch between Lessons and Grammar within a level. Browse by chapter section or grammar group and search grammar by title, ID or German wording. A bookmarked topic takes priority, followed by the first untouched topic and then the first unfinished one. Group counts track topics tried, and row counts track distinct scenarios tried. The selected topic lists every scenario with a direct Start button on the right, or above the list on narrow screens.

Remember stores setup on this device per learner, unit and scenario. Lessons accept up to three manual expressions and offer only reviewed grammar pairings. Show every goal immediately. A1, A2 and B1 scenes start from the situation even with a saved “Partner starts” preference. Any prior words from the partner belong in the setup. Other modes retain their existing first-speaker behaviour.

## Welcome scene

Signed-out visitors arrive at `/signin`. Start practising begins Google sign-in directly and returns to Today. Signed-in visitors skip the welcome scene. Signing out returns to the scene. In local single-user mode, visit `/signin` to preview the scene and choose Start practising to open Today. The scene supports pausing and respects reduced motion.

### Browser speech availability

German dictation and playback are independent. Practice prefers installed German voices. If the browser offers only online German voices, the learner can allow the browser’s speech provider to receive playback text for this conversation. Reloading clears permission. Preview and report playback ask for each online replay. With no German voice, the app suggests installing one in device speech settings.

Speech controls use muted icon hints. Dictation checks for an existing download in the background. Downloads and recording start only on request. Playback retries a failed start once, preferring another installed German voice. Online playback still requires permission. Technical failures go to Sentry as fixed codes without speech content.

### Memory

Memory displays 18 starter skills in four groups, with additional saved skills as needed. Each ten-dot ring runs clockwise from the top, oldest first. Filled green indicates correct, amber indicates help, solid red indicates a correction and gray marks an unused slot. The center gives the starting level. The status below each ring follows [Memory scoring](progress.md#memory-scoring).

Select a ring to review examples clockwise from the top, then any remaining examples newest first. The top of the dialog stays fixed as its height changes. Arrow keys move between examples. Escape closes the dialog and restores focus. Open conversation highlights the source turn in the report. YouTube searches use public topic keywords. Words opens saved vocabulary corrections. This is wrong removes one example after confirmation. Forget this skill clears the skill. The heading offers a private export and a confirmed global reset. See [Memory v1](memory-v1.md).
