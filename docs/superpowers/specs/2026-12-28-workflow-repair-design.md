# Workflow repair

**Why:** the plugin loads, but parts of the workflow contradict each other or break outside the author's machine, and nothing enforces its two most skippable rules.

**Goals:** skills, agents, commands, rules and instruction files agree; Figwright starts both as a plugin and from a clone; two Claude Code hooks enforce read-only Figma access and the responsive sweep.

**Non-goals:** new features, Antigravity hooks, choosing a license.

**Approaches:** (1) repair and add hooks, chosen; (2) fix paths only, leaves the conflicting skill; (3) rebuild, unnecessary.

**Decisions**
- `pixel-perfect-ui` becomes a short Laravel/Figwright verification loop; its React references and scripts are removed.
- One layout: `docs/design/<screen>/spec.md` and `docs/design/<screen>/reference/<screen>-<width>.png`.
- Figma guard: any Figwright tool that is not marked read-only by the pinned server asks first, unknown tools included.
- Sweep gate: in a project with `docs/design/`, a file under `resources/views` or `resources/css` newer than the last clean 320-to-1920 sweep (or the session start) blocks the next stop once.
  File times replaced watching edit tools after a live test showed the agent writing CSS through the shell.
  Known limit: a clean sweep of any one page clears the gate.
