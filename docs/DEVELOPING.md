# Developing Living Shaders

Clone the repository, then load the folder itself instead of an installed copy. Add it to the `env` block of `~/.claude/settings.json`, with `:` between folders, and start a new session:

```json
{ "env": { "CLAUDE_CODE_PLUGIN_DIRS": "/path/to/Claude-Shaders" } }
```

If you also installed the mod, uninstall it first, so only one of the two runs.

## Files

| File | What it does |
| --- | --- |
| `hooks/mood.ts` | Turns events into the eight numbers every shader reads |
| `hooks/register.tsx` | The hooks and `/shader` |
| `hooks/themes/index.ts` | The list of themes |
| `hooks/picker.tsx` | The button above the message box, and the row of theme pictures it opens |
| `hooks/themes/look.ts` | Builds a theme's colors, glass and sounds |
| `hooks/themes/<name>/` | One theme: `index.tsx` is its look, `scene.ts` its shader and `still.ts` its still pictures, both written by scripts |
| `scenes/<name>.ts` | A theme's own shader code: change this, not `scene.ts` |
| `scenes/parts/` | Shader code that themes share. The app takes one file for each shader, so `scenes.ts` puts them together |
| `scripts/scenes.ts` | Writes every `scene.ts`; `--check` says which are out of date |
| `scripts/stills.ts` | Draws a theme's still pictures from its shader |
| `scripts/preview.ts` | Plays themes on the graphics card, in a browser nobody sees |
| `scripts/sessions.ts` | Draws the README's example sessions to `docs/sessions/`, the same way. With `--move` it records them to `preview/sessions/`, which takes ffmpeg: commit those to the `media` branch, where the README finds them |

```bash
claude plugin validate .
claude plugin test .
bun install
bun run scenes && bun run preview
```

The preview writes a picture of every mood, and one sheet of them all, to `preview/<name>/`. It also checks for flashes, for how readable text is on the glass, and that no scene's particles cover more than it declares: past that the app draws none of them. Name themes to draw only those: `bun run preview flame abyss`. Its flash check approximates the app's own, which has the last word.

`glass.png` shows the scene through the app's main panel, and `switch.png` shows it leaving and arriving.

To add a theme, write `scenes/<name>.ts`, run `bun run scenes` and `bun run stills <name>`, copy a theme's `index.tsx`, then name it in `hooks/themes/index.ts` and in the `options` of `.claude-plugin/plugin.json`.

`hooks/make-colors.js` is a copy of Claude Code's own helper. Leave it as it is, and copy it again when Claude Code updates.

## Sharpness and the NVIDIA script

On a laptop with two graphics chips the app may pick the slower one. There it starts a scene at fewer pixels, and changes how many as the chip gets busy or free, so the picture goes soft and sharp again. A scene whose weak sharpness in `claude plugin validate` is 0.75 or more is cut the least. `scripts/claude-on-nvidia.sh` starts the app on the NVIDIA card instead. Quit the app first. It moves the whole app and not just the shader, and uses more battery. It opens the app through X11, as on Wayland the app crashed at once on a laptop whose screens hang on the other chip. If it closes within 20 seconds with an error, the usual Claude opens instead. This way of starting it is untested. `--check` says what it would run without running it.
