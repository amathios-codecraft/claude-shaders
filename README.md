# Living Shaders

A living background for the Claude desktop app. A shader plays across the whole window, behind the app's frosted panels, and follows what Claude is doing. You can tell at a glance whether it is thinking, needs you, failed or finished.

It is an official-style mod: it patches nothing in the app, and it never stores or sends any text. It only reads what kind of thing is happening.

## Themes

| Theme | Idle | Thinking | A tool call | A subagent | An error | Finished |
| --- | --- | --- | --- | --- | --- | --- |
| **Aurora** | green curtains over a dark ridge | blue and violet folds | a ring of light | a wandering light | crimson sky | gold and emerald |
| **Ink** | pale ink on black water | deep blue ink | a drop lands | a small drop spreading in rings | vermilion | seams of gold leaf |
| **Abyss** | faint light in deep water | glowing plankton gathers | a sonar ping | a jellyfish | red water, black ink | golden sunbeams |
| **Event Horizon** | a black hole and its blue disk | the disk turns violet | a star falls in | a moon | the disk tears, red | a jet of light |
| **Hearth** | low fire over coals | violet-edged flames | a fan of sparks | a hanging lantern | smoke and dull red | tall golden fire |

Every theme speaks the same language:

- **Writing** sends something up from the message box: light, brush hairs, bubbles or sparks.
- **Waiting for you** is slow amber breathing.
- **A failed tool** is red for 3.5 seconds. **A failed turn** stays red until your next message.
- **Finished** swells once, then stays gold until your next message.

A burst of tool calls answers once a second at most, because the app stops shaders that flash.

## Install

Add this folder to `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block of `~/.claude/settings.json`, with `:` between folders, and start a new session:

```json
{ "env": { "CLAUDE_CODE_PLUGIN_DIRS": "/path/to/Claude-Shaders" } }
```

To remove it, take the folder out again.

## Use

- `/shader` opens a row of theme pictures above the message box. Click one to switch. The row stays until you close it, type `/shader` again or send a message. If that space is collapsed or busy, you get a text list instead.
- `/shader ink` picks one. The start of a name is enough: `/shader hor`.
- `/shader next` moves to the next one. So does **Next background** in the right-click menu, on any spot that isn't a link, code or selected text.
- `/shader off` and `/shader on` switch it. The choice is remembered for new sessions.
- **Background theme** in the settings menu sets the default.

Each theme has three quiet sounds: an answer is ready, Claude needs you, and the turn failed. They are off until you press the speaker in the session's title bar.

Every theme is dark, and puts the session in dark mode. Under Reduce Motion, or where the shader can't play, a still picture shows instead and doesn't react.

## On an NVIDIA card

On a laptop with two graphics chips the app may pick the slower one, and draw a softer picture. `scripts/claude-on-nvidia.sh` starts the app on the NVIDIA card instead. Quit the app first. This is untested, moves the whole app and not just the shader, and uses more battery. `--check` says what it would run without running it.

## Develop

| File | What it does |
| --- | --- |
| `hooks/mood.ts` | Turns events into the eight numbers every shader reads |
| `hooks/register.tsx` | The hooks and `/shader` |
| `hooks/themes/index.ts` | The list of themes |
| `hooks/picker.tsx` | The row of theme pictures above the message box |
| `hooks/themes/look.ts` | Builds a theme's colors, glass and sounds |
| `hooks/themes/<name>/` | One theme: `scene.ts` is its shader, `still.ts` its still picture, `index.tsx` its look |
| `scripts/` | Runs a theme's shader on the CPU, to look at it without the app |

```bash
claude plugin validate .
claude plugin test .
bun install && bun run preview
```

The preview writes a picture of every mood, and one sheet of them all, to `preview/<name>/`. It also checks for flashes and for how readable text is on the glass. Name themes to draw only those: `bun run preview ink abyss`. Its flash check approximates the app's own, which has the last word.

To add a theme, copy a theme's folder, then name it in `hooks/themes/index.ts` and in the `options` of `.claude-plugin/plugin.json`.

`hooks/make-colors.js` is a copy of Claude Code's own helper. Leave it as it is, and copy it again when Claude Code updates.
