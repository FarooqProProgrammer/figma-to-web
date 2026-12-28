---
name: pixel-perfect-ui
description: The measure, diff, fix and re-measure loop for a Laravel screen built from Figma. Use after implementing or changing a screen or component, when it has to match its Figma frame to within one pixel.
---

# Pixel-perfect verification loop

For screens built with the `figma-to-web:figma-to-laravel` skill. The design is read through Figwright only, and the project rules win over any general CSS advice.

You need the screen's spec (`docs/design/<screen>/spec.md`), its 1x reference images (`docs/design/<screen>/reference/<screen>-<width>.png`) and the app running with the design fixture. `figma-check` below is `node "${CLAUDE_PLUGIN_ROOT}/scripts/figma-check.mjs"`.

## The loop

At each frame width, widest first:

1. `figma-check measure` the elements in the spec's layout tree. Fix unavailable fonts before anything else: a fallback font makes every text measurement wrong.
2. `figma-check compare` against the reference image, then open `diff.png`.
3. List every deviation: geometry over 1px, any wrong color, font or weight, any solid region in the diff.
4. Fix the cause of the highest one on the page first, since it shifts everything below. `figma-to-css.md` in the `figma-to-laravel` skill has the usual causes.
5. Repeat from step 1.

Stop when nothing is listed, or when two rounds make no progress on a deviation; record that one in `docs/screens/<screen>.md` with its reason.

Then run `figma-check sweep` from 1920px down to 320px and fix what it reports until it is clean.

## Rules

- A number from `measure` is evidence; a screenshot that looks right is not.
- Never edit the spec or reference images to match the code. Re-read Figma instead.
- Do not add `<br>`, fixed heights or per-width nudges to force a match.
- Thin anti-aliasing fringes around text and curves are expected. Everything else is a deviation.
