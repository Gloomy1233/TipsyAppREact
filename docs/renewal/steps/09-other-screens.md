# Step 09: Rebuild the other screens

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md`, `DESIGN.md` and the screen checklist in `PROGRESS.md`, all in `docs/renewal/`.
Skills: `design-skills:accessibility-audit`, `icons8:motion`, `icons8:ux-writing`. Load each when you reach that part.

## Goal
No screen feels like the old app, and the whole thing feels like one product.

## Do
1. Rebuild every remaining screen on the checklist to the standard of step 08, including settings, profile, sheets, dialogs, permission prompts and notifications.
2. Make sure the basics exist and work: edit profile, sign out, delete account and its data, block and report people, notification choices, and privacy choices for location. Build the ones that are missing, or list them for step 10 if they need backend work.
3. **Motion.** Connect screens where movement explains what happened. Keep it short, interruptible and absent when reduced motion is on.
4. **Words.** Go through all visible text once: consistent terms, verbs on buttons, errors that say what to do next. Move text into one place so that translation is possible later.
5. **Accessibility.** Go through the main flows with TalkBack, and check labels, order, contrast, touch targets and largest text size.
6. Remove old components, styles and assets that nothing uses anymore.

## Done when
- Every screen on the checklist is done, and none uses old styles.
- Every button leads somewhere that works.
- `npm run check` passes, and after images are saved.
