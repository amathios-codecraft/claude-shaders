# Living Shaders

A living background for the Claude desktop app. A shader plays across the whole window, behind the app's frosted panels, and follows what Claude is doing. You can tell at a glance whether it is thinking, needs you, failed or finished.

It is an official-style mod: it patches nothing in the app, and it never stores or sends any text. It only reads what kind of thing is happening.

## What it shows

| Claude is… | Aurora |
| --- | --- |
| idle | dim green curtains, drifting slowly |
| thinking | curtains fold and turn blue and violet |
| writing | fine streaks of light rise off the message box |
| using a tool | brighter curtains, and one ring from the message box |
| running subagents | one wandering light each, up to four |
| waiting for you | slow amber breathing |
| past a failed tool | red for 3.5 seconds |
| stopped by an error | deep red until your next message |
| finished | one gold swell, then a gold and emerald glow until your next message |

A burst of tool calls sends one ring a second at most, because the app stops shaders that flash.

## Install

Add this folder to `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block of `~/.claude/settings.json`, with `:` between folders, and start a new session:

```json
{ "env": { "CLAUDE_CODE_PLUGIN_DIRS": "/path/to/Claude-Shaders" } }
```

To remove it, take the folder out again.

## Use

- `/shader` lists the themes.
- `/shader aurora` picks one. The start of a name is enough.
- `/shader off` and `/shader on` switch it. The choice is remembered for new sessions.
- **Background theme** in the settings menu sets the default.

Aurora is a night scene, so it puts the session in dark mode. Under Reduce Motion, or where the shader can't play, a still picture shows instead and doesn't react.

## Develop

| File | What it does |
| --- | --- |
| `hooks/mood.ts` | Turns events into the eight numbers every shader reads |
| `hooks/register.tsx` | The hooks and `/shader` |
| `hooks/themes/index.ts` | The list of themes |
| `hooks/themes/aurora/` | One theme: its shader, still picture, colors and glass |
| `scripts/` | Runs a theme's shader on the CPU, to look at it without the app |

```bash
claude plugin validate .
claude plugin test .
bun install && bun run preview aurora
```

The preview writes a picture of every mood and one sheet of them all to `preview/aurora/`, and checks for flashes. It approximates the app's own flash check, which has the last word.

To add a theme, copy `hooks/themes/aurora/`, then name it in `hooks/themes/index.ts` and in the `options` of `.claude-plugin/plugin.json`.

`hooks/make-colors.js` is a copy of Claude Code's own helper. Leave it as it is, and copy it again when Claude Code updates.
