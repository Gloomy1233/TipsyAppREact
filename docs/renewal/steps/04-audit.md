# Step 04: Find what is wrong

Effort: high. Ultracode: yes, one workflow of about 8 agents.
First read `docs/renewal/RULES.md` and `docs/renewal/APP.md`.

## Goal
`docs/renewal/ISSUES.md`: a list of real, confirmed problems that step 06 can fix without investigating again. No app code changes.

## Do
1. Run a workflow as a pipeline. Four reviewers search, and each one's findings go straight to one checker who tries to disprove them by reading the code. Tell every agent to navigate with CodeGraph and start from the leads in `APP.md`.
   - **Correctness**: races, stale state, unhandled failures, dates and time zones, broken navigation, listeners never removed.
   - **Security and privacy**: Firebase rules and storage rules against how the app uses them, trust placed in the client, exposed keys, location data, personal data readable by others.
   - **Speed and cost**: needless renders, long lists, image sizes, map performance, unbounded reads and listeners, missing indexes, start-up time.
   - **Real-world use**: offline, denied permissions, slow network, empty accounts, expired sessions, Android back button, small screens, large text. Include the usage terms of the OpenStreetMap tile and geocoding servers the app calls.
2. Merge duplicates yourself and drop anything the checker disproved. If a checker returned no verdict on a finding, mark it unconfirmed; don't drop it.
3. Write `ISSUES.md`, sorted by severity:
   - **P0**: data exposure, data loss, crash in a main flow.
   - **P1**: a main flow gives a wrong result or gets stuck.
   - **P2**: everything else worth fixing.
   - For each: ID, file and line, what the user experiences, how to trigger it, suggested fix, and whether it was confirmed by reading or by running.

## Done when
- Every P0 and P1 has a concrete trigger.
- P0 issues that can be shown on the emulator or with the Firebase emulators were shown there.
- If a P0 affects the live app now, it is at the top of `NEEDS-YOU.md` and of your closing message.
