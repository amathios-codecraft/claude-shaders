# Living Shaders

A living background for the Claude desktop app. A shader plays across the whole window, behind frosted glass, and follows what Claude is doing. You can tell at a glance whether it is thinking, needs you, failed or finished.

There are **19 themes**, all dark. You switch them with a button above the message box.

<table>
<tr><td width="50%"><a href="docs/sessions/aurora.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/aurora.webp" alt="An example session over the Aurora theme, with the background moving"></a><br><b>Aurora</b>: light rains up from the message box while Claude writes</td><td width="50%"><a href="docs/sessions/flame.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/flame.webp" alt="An example session over the Flame theme, with the background moving"></a><br><b>Flame</b>: golden fire when the answer is ready</td></tr>
<tr><td width="50%"><a href="docs/sessions/contours.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/contours.webp" alt="An example session over the Contours theme, with the background moving"></a><br><b>Contours</b>: a living map, violet while Claude thinks</td><td width="50%"><a href="docs/sessions/hexes.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/hexes.webp" alt="An example session over the Hexes theme, with the background moving"></a><br><b>Hexes</b>: a tool call runs out through the honeycomb</td></tr>
<tr><td width="50%"><a href="docs/sessions/murmuration.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/murmuration.webp" alt="An example session over the Murmuration theme, with the background moving"></a><br><b>Murmuration</b>: birds at dusk while Claude rests, with the theme picker open</td><td width="50%"><a href="docs/sessions/glass.jpg"><img src="https://raw.githubusercontent.com/amathios-codecraft/claude-shaders/media/glass.webp" alt="An example session over the Liquid Glass theme, with the background moving"></a><br><b>Liquid Glass</b>: three subagents, each stirring the glass</td></tr>
</table>

<sub>The scenes, colors and glass are drawn by the mod's own shaders. The conversations are made up, and the window around them is a likeness of the app. Click one for a sharp still picture.</sub>

## Install

### Ask Claude

Open a session in the Code tab of the desktop app and send:

```text
Install this mod for me: https://github.com/amathios-codecraft/claude-shaders
```

Then start a new session. The background opens after about three seconds.

### In the app

Click **+** beside the message box, then **Plugins**, then **Add marketplace**. Enter `amathios-codecraft/claude-shaders`, then add **living-shaders**.

### In a terminal

```bash
claude plugin marketplace add amathios-codecraft/claude-shaders
```

```bash
claude plugin install living-shaders@living-shaders
```

### Update or remove

```bash
claude plugin update living-shaders@living-shaders
```

```bash
claude plugin uninstall living-shaders@living-shaders
```

### Steps for Claude

If someone gave you this page and asked you to install the mod:

1. Run the two commands under **In a terminal**. Install for the user, which is the default.
2. If there is no `claude` command, point them to **In the app**. Don't edit their settings instead.
3. Check that `claude plugin list` shows `living-shaders` as enabled.
4. Tell them to start a new session, and that the **Background** button above the message box switches themes.

## Themes

| Theme | Idle | Thinking | A tool call | A subagent | An error | Finished |
| --- | --- | --- | --- | --- | --- | --- |
| **Aurora** | green curtains of light | blue and violet folds | a ring of light from the message box | a small wandering light | crimson light | gold and emerald |
| **Hexes** | a dark honeycomb, faintly lit | bluer, quicker light | a ring runs out from the message box | a lit cell that wanders | red cells | a wave of gold |
| **Abyss** | rays from above, fading to black | indigo water | a pulse of light down the rays | one more bright ray | red water | golden rays |
| **Event Horizon** | a black hole and its blue disk | the disk turns violet | a star falls in | a moon | the disk tears, red | a jet of light |
| **Flame** | low fire along the bottom edge | violet-edged flames | a tongue leaps up | a tongue of its own | smoke and dull red | golden fire |

The rest are drawn from one real fluid. Unseen things wander through the window, stir it and leave matter in it:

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

## Use

- The **Background** button above the message box shows and names the theme. Click it for a row of theme pictures, and click one to switch. **Off** stays on the left, and the themes scroll sideways beside it. The row stays until you close it.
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

### On a computer with two graphics chips

Many laptops have a slow graphics chip built into the processor and a faster separate one, such as an NVIDIA or AMD card. The app often runs on the slow one. It then lowers the background's sharpness to keep up, so the picture can turn soft, or go soft and sharp again.

If you see that, try running Claude on the faster chip. Your system's graphics settings usually let you choose one for each app. It uses more battery.

## Good to know

- It needs the Claude desktop app, and shows in the Code tab. It has only been run on Linux so far.
- It uses the app's own mod system and patches nothing.
- It sees only what kind of thing is happening, such as a tool call or an error. It never stores or sends any text.

What changed in each version is in [VERSION_HISTORY.md](VERSION_HISTORY.md). To change the mod or add a theme, see [docs/DEVELOPING.md](docs/DEVELOPING.md).

## License

[MIT](LICENSE). `hooks/make-colors.js` and `hooks/make-colors.d.ts` are copies of Claude Code's own helper, which Anthropic provides for mods, and aren't covered by it.
