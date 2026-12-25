# Version History

## 0.8.1 — 2026-12-25
- Install the mod from its repository, by giving Claude the URL, in the app, or with two commands
- Show six example sessions in the README, with backgrounds that move, drawn by the mod's own shaders
- Move the notes for developers out of the README to a page of their own
- Add the MIT license
- Take out the script that starts the app on an NVIDIA card, and say in the README when a faster graphics chip helps

## 0.8.0 — 2026-12-25
- Add a button above the message box that shows and names the background, and opens the picker, even while Claude works
- Start each session at Off for three seconds, then open the background with the usual animation, as a scene could come up corrupted while the app was still loading
- Fix scenes standing to the left and opening from the bottom left corner after a switch made while a question or a menu was open
- Take "Choose a background" out of the right-click menu, which the app never offers on empty space

## 0.7.2 — 2026-12-24
- Bring back the look Galaxies had in 0.6.0, and keep only the clearer panels
- Make a dozen themes cheaper to draw without changing how they look, so the app blurs them less when the graphics chip is busy
- Start the app through X11 in the NVIDIA script, as it crashed at once on Wayland, and open the usual Claude if it still fails
- Say on the desktop why the NVIDIA script didn't start the app, for when it is started from an icon

## 0.7.1 — 2026-12-24
- Fix Murmuration's birds, Wind's strokes, Bioluminescence's glow and the arms and stars of Galaxies never showing in the app, which draws no particles once they cover more than a scene declares
- Add "Choose a background" to the right-click menu, which opens the picker even while Claude works
- Keep the picker open until it is closed, so a theme can be switched while Claude works
- Fix two quick /shader commands closing the picker again
- Blur Wind, Bioluminescence and Bubbles much less behind the panels
- Check particle cover in the preview, by the app's own rule

## 0.7.0 — 2026-12-24
- Hide the wait on a theme switch: the old scene closes into the message box, and the new one opens out of it, also to and from Off
- Remove the Sand and Embers themes
- Bring back Aurora's first look, without the ground and stars
- Make Murmuration's birds larger and sharper, under a lighter sky and clearer panels
- Sharpen Galaxies: arms wound from thin threads, stars as sharp as the screen, and clearer panels
- Show each theme through the app's glass, and its switch, in the preview

## 0.6.0 — 2026-12-24
- Add seven themes of things the fluid carries, after Eternal Flow: Sand, Embers, Wind, Bubbles, Bioluminescence, Murmuration and Galaxies

## 0.5.0 — 2026-12-24
- Add nine themes drawn from one real fluid, after Eternal Flow: Liquid Glass, Smoke, Contours, Caustics, Oil Slick, Ferrofluid, Sunset Clouds, Glyph Rain and Lightning

## 0.4.0 — 2026-12-24
- Remove the Ink theme
- Rework Aurora into nothing but curtains of light, with no ground and no stars
- Rework Abyss into rays from above that fade to black, with no ground, plankton or jellyfish
- Rename Hearth to Flame, with fire that rises from the bottom edge, and carry a saved Hearth choice over
- Add the Hexes theme, a dark honeycomb after nikon-amathios.dev
- Fix a jet that could fill half the window in Event Horizon on some graphics cards
- Put Off first in the picker, always visible, and scroll the themes sideways beside it
- Find a theme by the start of its label too
- Preview on the graphics card, build scenes from shared parts, and draw still pictures from the shaders

## 0.3.1 — 2026-12-24
- Fix the theme pictures jumping when the pointer is over them
- Spread the pictures evenly over the whole row, and make Off a picture like the others
- Mark the current theme on its picture
- Mark the new theme at once on a switch, and set it without waiting for the choice to be saved

## 0.3.0 — 2026-12-24
- Add a theme picker with pictures above the message box, opened with /shader

## 0.2.0 — 2026-12-23
- Add the Ink, Abyss, Event Horizon and Hearth themes
- Add Next background to the right-click menu, and /shader next
- Add quiet sounds for done, needs you and failed, off until turned on in the title bar
- Add a script that starts the app on an NVIDIA card (untested)
- Check text readability in the offline preview, and draw every theme in one run

## 0.1.0 — 2026-12-23
- Add a full-window shader background that follows what Claude is doing
- Add the Aurora theme, with a still picture for Reduce Motion
- Add /shader to pick a theme or turn the background off
- Add an offline preview of every mood with a flash check
