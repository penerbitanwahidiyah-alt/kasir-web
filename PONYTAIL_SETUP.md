# Ponytail Setup for Wahidiyah Store

The **Ponytail** skill suite is installed in the workspace under the `.agents/skills/` directory. Antigravity automatically discovers any skill folder that contains a `SKILL.md` file, so no additional configuration is required.

## Installed Ponytail components
- `.agents/skills/ponytail/` – core lazy‑senior‑dev rule set (active via the `AGENTS.md` file).
- `.agents/skills/ponytail-audit/` – repo‑wide audit for bloat and risks.
- `.agents/skills/ponytail-debt/` – lists technical‑debt shortcuts.
- `.agents/skills/ponytail-gain/` – shows Ponytail's code‑size savings.
- `.agents/skills/ponytail-help/` – quick reference for commands and levels.
- `.agents/skills/ponytail-review/` – code‑review workflow that flags over‑engineering.

## How to invoke Ponytail skills
- Type `/ponytail` to run the core lazy‑senior‑dev mode on the next change you make.
- Use `/ponytail lite|full|ultra` to switch the aggressiveness level.
- Run `/ponytail-review` to get a concise review of the latest diff.
- Run `/ponytail-audit` for a one‑shot audit of the whole repository.
- Run `/ponytail-debt` to list any `shortcut:` comments.
- Run `/ponytail-gain` to see the savings Ponytail has measured.
- Run `/ponytail-help` for a short cheat‑sheet.

## Integration with Chrome Modern Web Guidance
The project already follows the guidelines described in `AGENTS.md`. The Ponytail rules do not conflict with those guidelines; they simply enforce minimal, native‑API‑first implementations. No further action is required.

## Verification
You can confirm the skills are loaded by opening the Antigravity **Slash Commands** palette – all the `/ponytail*` commands should appear.

---
*This file is for reference only and does not affect runtime.*
