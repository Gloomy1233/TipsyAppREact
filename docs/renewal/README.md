# Tipsy renewal: run order

Run one step per session, in order. For each step:

1. Open a **new session** in this project. A fresh session is the biggest token saver, because each step leaves its results in `docs/renewal/` for the next one.
2. Set the effort shown in the table.
3. Paste the line for that step.

The word `ultracode` has to be in the message you paste. It does nothing inside a file, so steps without it stay single-agent and cheap.

| Step | What you get | Effort | Ultracode |
|---|---|---|---|
| 01 Setup | Code-tree MCP, plugins, CLAUDE.md, app running on the emulator | medium | no |
| 02 Understand | `APP.md`: what the app does, every screen, all data, what is missing | high | no |
| 03 Features | `FEATURES.md` and one build brief per chosen feature | xhigh | **yes** |
| 04 Audit | `ISSUES.md`: confirmed bugs, security and performance problems | high | **yes** |
| 05 Foundation | Dependencies upgraded, tests and checks in place | high | no |
| 06 Fixes | Confirmed issues fixed, with tests | high | no |
| 07 Design system | New look, tokens, component kit, `DESIGN.md` | xhigh | no |
| 08 Main screens | Main flow rebuilt in the new design | high | no |
| 09 Other screens | Every other screen and state, motion, accessibility | high | no |
| 10 Backend | Data model, Firebase rules and functions for the new features | high | no |
| 11 Feature | One new feature, finished. **Repeat once per feature** | high | no |
| 12 Final review | Whole renewal reviewed, confirmed problems fixed | xhigh | **yes** |
| 13 Release | Icon, splash, store text, build profiles, README | medium | no |

The app in a browser has its own short list of steps, with effort levels: `WEB.md`.

## Lines to paste

**01, effort medium**

```text
Run git fetch, create branch renewal/01-setup from origin/renewal/00-prompts, then read docs/renewal/steps/01-setup.md and do all of it.
```

**02, effort high**

```text
Run git fetch, create branch renewal/02-understand from origin/renewal/01-setup, then read docs/renewal/steps/02-understand.md and do all of it.
```

**03, effort xhigh, ultracode**

```text
ultracode: run git fetch, create branch renewal/03-features from origin/renewal/02-understand, then read docs/renewal/steps/03-features.md and do all of it.
```

**04, effort high, ultracode**

```text
ultracode: run git fetch, create branch renewal/04-audit from origin/renewal/03-features, then read docs/renewal/steps/04-audit.md and do all of it.
```

**05, effort high**

```text
Run git fetch, create branch renewal/05-foundation from origin/renewal/04-audit, then read docs/renewal/steps/05-foundation.md and do all of it.
```

**06, effort high**

```text
Run git fetch, create branch renewal/06-fixes from origin/renewal/05-foundation, then read docs/renewal/steps/06-fixes.md and do all of it.
```

**07, effort xhigh**

```text
Run git fetch, create branch renewal/07-design-system from origin/renewal/06-fixes, then read docs/renewal/steps/07-design-system.md and do all of it.
```

**08, effort high**

```text
Run git fetch, create branch renewal/08-main-screens from origin/renewal/07-design-system, then read docs/renewal/steps/08-main-screens.md and do all of it.
```

**09, effort high**

```text
Run git fetch, create branch renewal/09-other-screens from origin/renewal/08-main-screens, then read docs/renewal/steps/09-other-screens.md and do all of it.
```

**10, effort high**

```text
Run git fetch, create branch renewal/10-backend from origin/renewal/09-other-screens, then read docs/renewal/steps/10-backend.md and do all of it.
```

**11, effort high, new session for each feature until PROGRESS.md shows none left**

```text
Run git fetch, check out the most recently committed origin/renewal/* branch, read docs/renewal/steps/11-feature.md and build the next unbuilt feature on its own new branch.
```

**12, effort xhigh, ultracode**

```text
ultracode: run git fetch, create branch renewal/12-final-review from the most recently committed origin/renewal/* branch, then read docs/renewal/steps/12-final-review.md and do all of it.
```

**13, effort medium**

```text
Run git fetch, create branch renewal/13-release from origin/renewal/12-final-review, then read docs/renewal/steps/13-release.md and do all of it.
```

## Good to know

- Each branch builds on the one before, so the last branch contains everything. Nothing touches `master` until you merge.
- If a step runs out of room, paste the same line in a new session and add "continue, the branch already exists".
- Anything only you can do (logins, keys, paid accounts) is collected in `NEEDS-YOU.md`.
- After step 03, you can reorder or delete features in `FEATURES.md` before going on.
