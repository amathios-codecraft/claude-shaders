# Living Shaders

A living background for the Claude desktop app. A shader plays across the whole window, behind the app's frosted panels, and follows what Claude is doing. You can tell at a glance whether it is thinking, needs you, failed or finished.

It is an official-style mod: it patches nothing in the app, and it never stores or sends any text. It only reads what kind of thing is happening.

## Themes

| Theme | Idle | Thinking | A tool call | A subagent | An error | Finished |
| --- | --- | --- | --- | --- | --- | --- |
| **Aurora** | green curtains of light | blue and violet folds | a ring of light from the message box | a small wandering light | crimson light | gold and emerald |
| **Hexes** | a dark honeycomb, faintly lit | bluer, quicker light | a ring runs out from the message box | a lit cell that wanders | red cells | a wave of gold |
| **Abyss** | rays from above, fading to black | indigo water | a pulse of light down the rays | one more bright ray | red water | golden rays |
| **Event Horizon** | a black hole and its blue disk | the disk turns violet | a star falls in | a moon | the disk tears, red | a jet of light |
| **Flame** | low fire along the bottom edge | violet-edged flames | a tongue leaps up | a tongue of its own | smoke and dull red | golden fire |

The rest are drawn from one real fluid, after Eternal Flow. Unseen things wander through the window, stir it and leave matter in it:

| Theme | What the fluid looks like |
| --- | --- |
| **Liquid Glass** | thick, glossy, colored glass |
| **Smoke** | soft plumes that shade themselves |
| **Contours** | a living map in glowing lines |
| **Caustics** | clear water that bends sunlight into webs |
| **Oil Slick** | a rainbow film on wet asphalt |
| **Ferrofluid** | a black magnetic liquid that stands up in spikes |
| **Sunset Clouds** | clouds in front of a low evening sun |
| **Glyph Rain** | green characters, lit by the fluid under them |
| **Lightning** | slow bolts that creep through it |
| **Wind** | silky strokes that fade |
| **Bubbles** | soap bubbles that swell and pop |
| **Bioluminescence** | a night sea that glows where it is stirred |
| **Murmuration** | flocks of birds against the last light |
| **Galaxies** | turning galaxies that wind their arms from thin threads of light |

In these, thinking makes everything move faster, a tool call is a burst, each subagent circles on its own, and the colors turn amber, red or gold.

Every theme speaks the same language:

- **Writing** sends something up from the message box: light, sparks or jets of the fluid.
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

- The **◐ Background** button above the message box names the theme that shows. Click it for a row of theme pictures, and click one to switch. **Off** stays on the left, and the themes scroll sideways beside it. The row stays until you close it.
- `/shader` opens the same row. If that space is collapsed or busy, you get a text list instead.
- `/shader flame` picks one. The start of a name is enough: `/shader hor`.
- `/shader next` moves to the next one. So does **Next background** in the right-click menu, on the text of a message, away from links, code and selected text. The app offers nothing of a mod's on empty space.
- While Claude works, the app holds typed commands back until a pause. Clicks aren't held: use the button.
- On a switch the old scene closes into the message box and the new one opens out of it. The app needs a second or two to start a new shader, and the dark moment between them covers that. **Off** closes the same way.
- A session starts at **Off** for three seconds while the app loads, then the background opens in the same way.
- `/shader off` and `/shader on` switch it. The choice is remembered for new sessions.
- **Background theme** in the settings menu sets the default.

Each theme has three quiet sounds: an answer is ready, Claude needs you, and the turn failed. They are off until you press the speaker in the session's title bar.

Every theme is dark, and puts the session in dark mode. Under Reduce Motion, or where the shader can't play, a still picture shows instead and doesn't react.

## On an NVIDIA card

On a laptop with two graphics chips the app may pick the slower one. There it starts a scene at fewer pixels, and changes how many as the chip gets busy or free, so the picture goes soft and sharp again. A scene whose weak sharpness in `claude plugin validate` is 0.75 or more is cut the least. `scripts/claude-on-nvidia.sh` starts the app on the NVIDIA card instead. Quit the app first. It moves the whole app and not just the shader, and uses more battery. It opens the app through X11, as on Wayland the app crashed at once on a laptop whose screens hang on the other chip. If it closes within 20 seconds with an error, the usual Claude opens instead. This way of starting it is untested. `--check` says what it would run without running it.

## Develop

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
