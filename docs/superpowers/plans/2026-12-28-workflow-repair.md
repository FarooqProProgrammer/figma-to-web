# Workflow repair plan

- [x] `scripts/plugin.test.mjs`: links, paths, manifests, hooks. Watch it fail.
- [x] `hooks/`: `hooks.json`, `guard-figma.mjs`, `sweep-gate.mjs`.
- [x] Rewrite `pixel-perfect-ui`; drop its lock entry.
- [x] Fix paths and contradictions in agents, commands, rules, skill, AGENTS.md, AGENT.md, README.
- [x] Fix `.mcp.json` startup; add CLAUDE.md, GEMINI.md; bump to 0.4.0.
- [x] Verify: `npm test`, `claude plugin validate`, plugin inventory, MCP startup in both modes.
