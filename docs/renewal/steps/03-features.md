# Step 03: Invent the features

Effort: xhigh. Ultracode: yes, one workflow of about 6 agents.
First read `docs/renewal/RULES.md` and `docs/renewal/APP.md`.

## Goal
Decide what this app becomes. Be bold: the result should make someone say "wait, it does that?" and still be buildable on this stack. No app code changes.

## The bar for an idea
- It belongs to this app. If it would fit equally well in any social app, drop it or find the twist that makes it ours.
- It starts from a real moment: who, where, what time, what they feel, what they do now instead.
- It can be shown in ten seconds and explained in one sentence.
- Generic additions such as a chatbot, points and badges, or a feed don't count unless the twist is the point.
- It works for a brand-new user with no friends on the app, or says how it gets past that.
- It never rewards drinking more, exposes someone's live location by default, or makes leaving harder.

These examples show the level to beat. They were written without reading the code, going only by the app's name and its map and event features, so don't adopt one unless it earns its place:
- **Quorum**: a plan stays secret until enough friends quietly say yes, so nobody gets publicly turned down.
- **Morning reveal**: everyone's photos from the night stay locked until noon the next day, then open for all at once.
- **Moving party**: the group votes on the next stop and the map redraws the route with walking times for latecomers.
- **Last call**: as the night ends, the app switches to rides, a shared walk home and an "I'm home" check that closes by itself.
- **Room temperature**: the map glows by how a place feels right now, from anonymous taps, without showing who is there.

## Do
1. Run the workflow:
   - Four idea agents in parallel, eight ideas each. Give each one `APP.md` and a different viewpoint: the host under stress, the guest who knows nobody, the group deciding what to do next, and a wildcard who uses phone hardware, time, place and sound in unexpected ways.
   - Then two judges who see all the ideas together, merge duplicates and score them. One judges delight and distinctiveness. The other judges feasibility, safety, running cost and dependence on many users.
2. Do the final choice yourself. Pick 5 to 8 features that make one coherent product, not a pile: one signature feature, a few that support it, and the basics that people expect and the app lacks. Combining two ideas is welcome.
3. Write `docs/renewal/FEATURES.md`: the product in one sentence, the chosen features in build order with the reason for each, what each reuses, and a short list of rejected ideas with the reason.
4. Write one brief per feature in `docs/renewal/features/NN-name.md`, one page at most: the moment, the flow screen by screen, what is stored, permissions, empty, error and offline behavior, abuse and privacy cases, what is left out of the first version, and acceptance checks that can be run.
5. Add a feature checklist to `PROGRESS.md` for step 11 to work through.

## Done when
- Each brief could be built in one session by someone who has read only `APP.md` and that brief.
- Anything that costs money or needs a new account is in `NEEDS-YOU.md`, with a free alternative where one exists.
