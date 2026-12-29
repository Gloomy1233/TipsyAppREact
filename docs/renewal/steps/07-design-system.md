# Step 07: New look and component kit

Effort: xhigh. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md` and `FEATURES.md`, all in `docs/renewal/`. Look at a few screenshots in `before/`.
Skills: `frontend-design:frontend-design` for the direction, `icons8:design-tokens` for the tokens, `vectorlab-ux-skills:anti-slop` to challenge the result. Icons through the Supericons MCP. If they are installed, use the Expo and `building-react-native-apps` skills for native details.

## Goal
A look people recognize without seeing the logo, and a component kit that makes the next steps fast.

## Do
1. **Direction.** Sketch three clearly different directions in a few lines each: idea, mood, colors, type, shape, motion, and what the map looks like. Start from where the app is used: dark rooms, bright streets, one hand, short glances, low battery. Avoid the default AI look, such as purple gradients, glass cards, glowing blobs and emoji used as icons. Choose one and write down why.
2. **`docs/renewal/DESIGN.md`**, 200 lines at most: principles, color roles for dark and light, type scale, spacing, radius, elevation, icon set, motion durations and curves, haptics, map style, voice and wording, and a short list of things we never do.
3. **Tokens.** Put them in the NativeWind and Tailwind config with meaningful names, one source for both themes. Load fonts whose license allows app use.
4. **Components**, based on what `APP.md` and the feature briefs need: text, button, icon button, input, chip, card, list row, avatar and avatar group, bottom sheet, dialog, toast, tab bar, header, skeleton, empty state, error state, map marker and cluster. Each covers pressed, disabled, loading and error where they apply, plus screen reader labels, 48dp touch targets, large text and reduced motion.
5. **Signature.** Design one or two memorable details that belong to this app, such as how a map marker opens into an event or how joining feels in the hand. Build them to stay smooth on the emulator.
6. **Gallery.** Add a development-only screen that shows every component in both themes, and make sure it can't be reached in a release build.

## Done when
- The gallery works in dark and light, at normal and largest text size.
- Text contrast meets WCAG AA, measured rather than judged by eye.
- Before and after images of one real screen, rebuilt with the kit as proof, are in `docs/renewal/after/`.
