# Rules for every renewal step

## Working alone
- The user has asked not to be consulted during a step. Make the decision, note it in one line in `docs/renewal/PROGRESS.md`, and continue.
- If something needs the user (a login, a key, a paid account, a live deploy), add it to `docs/renewal/NEEDS-YOU.md` with exact instructions, work around it, and continue.
- You are authorized to commit and push to this step's own `renewal/*` branch.
- Not authorized: pushing to or merging into `master`, force-pushing, deploying to the live Firebase project, running migrations on live data, submitting to a store, or buying anything.

## Saving tokens
- Read `docs/renewal/APP.md` (once it exists) before any code. It is there so you don't have to explore again.
- Use the CodeGraph MCP (`codegraph_explore`) to find code. If `.codegraph/` is missing, as in a new worktree, run `codegraph init` first. Open a file only when you are about to change it or the graph's answer isn't enough.
- Never read `package-lock.json`, `node_modules`, build output or binary assets.
- Limit command output: quiet flags, failures only, `tail` for long logs.
- Use subagents or workflows only if the step file says to.
- Load only the skills the step names, when you reach the part that needs them.
- Take screenshots at reduced size, and only to check something you changed.
- Keep the docs you write short and factual. Later sessions pay to read them.

## Quality
- Respect the stack already here: Expo, React Native, TypeScript, NativeWind, Firebase. Replace a library only for a reason you can write down.
- Check library APIs against the installed version's documentation, not memory.
- After changing behavior, run the type check, lint and tests, then use the changed flow on the Android emulator. If you couldn't run something, say so plainly.
- No placeholder screens, dead buttons or fake data in production code paths.
- **Everything is testable in the demo city.** Whatever you add or change, add its cases to `src/services/api/seed/`: none, one, many, longest, full, refused, broken, over, and both sides if two people are involved. Raise `SEED_VERSION`, add the cases to `cover` in `scripts/check-demo.cjs`, run `npm run demo:check`, and list them in `DEMO.md`. The user asked for this for every feature, old and new.
- Never print, commit or log values from `.env` or key files. Refer to variables by name.

## Android on this machine (Windows)
- SDK: `%LOCALAPPDATA%\Android\Sdk`. `adb` and `emulator` are not on PATH, so use `platform-tools\adb.exe` and `emulator\emulator.exe` from there.
- Emulator to use: `Pixel_8_Pro_API_34`. For a small screen: `Pixel_2_API_23` if the app's minimum Android version allows it.
- An old Java comes first on PATH. For Gradle, set `JAVA_HOME` to `C:\Program Files\Android\Android Studio1\jbr` for that command only (the one in `Android Studio` is incomplete and does not start). `npm run release:build` finds it by itself.
- The `gh` and `claude` commands are not on PATH.

## Finishing a step
1. Update `docs/renewal/PROGRESS.md`: step, branch, what changed, what was verified and how, decisions, what is left.
2. Commit in logical pieces with clear messages.
3. Push with `git push -u origin <branch>`.
4. Tell the user in a few plain lines: what is new, what to look at, what was not verified, and which step is next.
5. End that message with the prompt for the next step, copied exactly from `docs/renewal/README.md` into its own `text` code block, with its effort level above it and a reminder to paste it in a new session. After step 11, repeat the step 11 prompt while `PROGRESS.md` shows unbuilt features, then give step 12. After step 13, say the renewal is finished.
