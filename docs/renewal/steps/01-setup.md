# Step 01: Setup

Effort: medium. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`.

## Goal
Every later session starts with a cheap way to navigate the code, the right skills, and an app that is known to run. No app behavior changes in this step.

## Do
1. **CodeGraph** (package `@colbymchenry/codegraph`, https://github.com/colbymchenry/codegraph). It builds a local tree and graph of the code that you query instead of reading files.
   - Read the install and Claude Code sections of its README first, and check its Node requirement against the installed Node.
   - Install it, turn its telemetry off, and register it for Claude Code in this project only (`--target=claude --location=local`). Check what the installer changed, and make sure any committed config works on Windows and has no personal paths.
   - Run `codegraph init`, ignore `.codegraph/` in git, and confirm that `codegraph status` is healthy and one `codegraph explore` query returns useful source.
2. **Plugins**, enabled at project scope in `.claude/settings.json`. Confirm each name against its official repository before adding it:
   - `expo@claude-plugins-official` (https://github.com/expo/skills)
   - `firebase@firebase` from marketplace `firebase/agent-skills` (https://firebase.google.com/docs/ai-assistance/agent-skills)
   - `building-react-native-apps` and `testing-react-native-apps` from marketplace `callstackincubator/agent-skills`
   - The `claude` command isn't on PATH. Edit the settings file, or run it through `npx -y @anthropic-ai/claude-code`. If an install needs the user, put it in `NEEDS-YOU.md`.
   - Design, accessibility, icon, UX writing and Android QA skills are already installed for this user. Don't add duplicates.
   - This is not a Kotlin, Unity or Spanner project. If those plugins can be turned off for this project, do it, since their descriptions cost tokens in every session. Otherwise add that to `NEEDS-YOU.md`.
3. **CLAUDE.md**, under 60 lines: one-paragraph description, the commands that actually work, folder layout, conventions found in the config files and `.cursor`, and an import line for `docs/renewal/RULES.md`.
4. **Baseline.** Install dependencies, then run the type check, lint, tests (if there are any) and `npx expo-doctor`. Start the app on the Android emulator, working out whether it runs in Expo Go or needs a development build. Record the results, including failures. Fix only what stops the app from starting.

## Done when
- CodeGraph answers a question about this repo, and its config is committed.
- CLAUDE.md commands were each run once.
- `PROGRESS.md` has the baseline, with a screenshot of the first screen in `docs/renewal/before/`.
- The closing message tells the user to start a new session so the MCP and plugins load.
