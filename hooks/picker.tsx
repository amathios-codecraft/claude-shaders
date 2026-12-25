import { THEMES } from './themes'
import type { DesktopElements, Drawing } from './themes/elements'

/** What Off shows in place of a scene: plain ground, and a struck-out circle. */
export const OFF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#17181c"/><g fill="none" stroke="#a3a6b0" stroke-width="4" stroke-linecap="round"><circle cx="80" cy="45" r="17"/><path d="M68.5 56.5L91.5 33.5"/></g></svg>`

/** The same on the button, drawn bolder: it is a tenth of the size there. */
const SMALL_OFF = OFF.replace('stroke-width="4"', 'stroke-width="9"').replace('r="17"', 'r="29"').replace('M68.5 56.5L91.5 33.5', 'M60 65L100 25')

/** Marks the theme that shows, on its picture: a longer label would be cut short. */
const MARK = `<rect x="3" y="3" width="314" height="174" rx="31" fill="none" stroke="#fff" stroke-width="6"/><circle cx="42" cy="42" r="22" fill="#fff"/><path d="M31 42.5l8 8 14-16" fill="none" stroke="#111318" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`

/** A tile's picture. It has a size of its own, so the app keeps its shape at any width. */
const tile = (svg: string, mark: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><clipPath id="tile"><rect width="320" height="180" rx="34"/></clipPath><g clip-path="url(#tile)">${svg.replace('<svg ', '<svg width="320" height="180" ')}</g>${mark}</svg>`

type Tile = { name: string; label: string; face: string }
const OFF_TILE: Tile = { name: 'off', label: 'Off', face: OFF }
const TILES: readonly Tile[] = Object.entries(THEMES).map(([name, { label, face }]) => ({ name, label, face }))

/**
 * What stands above the input while the picker is closed: a button that shows and names the theme, and opens it.
 *
 * The app draws a button with a picture in it as a tall card. So it is a plain one, and the Box is
 * the button to the eye: its border is there for the round corners alone.
 */
export function pickerButton({ Box, Button, Svg, Text }: DesktopElements, current: string, open: () => void): Drawing {
  const theme = THEMES[current]
  const label = `Background: ${theme?.label ?? 'Off'}`
  return (
    <Box>
      <Button key="open" label={label} plain onPress={open}>
        <Box alignItems="center" gap="sm" paddingX="md" paddingY="xs" backgroundColor="#ffffff1f" borderStyle="single" borderColor="#ffffff00">
          <Svg source={tile(theme?.face ?? SMALL_OFF, '')} alt="" width={28} height={16} />
          <Text>{label}</Text>
        </Box>
      </Button>
    </Box>
  )
}

/**
 * The row that button or /shader opens above the input: Off, a tile for every theme, and Close.
 *
 * Off stays in its place on the left. The themes scroll sideways beside it, in a
 * Box that takes the width left over, whatever is in it. The app sets a row that
 * ends in plain buttons as a notice, and lines up what is before them by its text,
 * which a hovered tile shifts: so the tiles are in a Box of their own, and only
 * Close is left to the app to place.
 */
export function picker(
  { Box, Button, Svg, Text }: DesktopElements,
  current: string,
  pick: (name: string) => unknown,
  close: () => void,
): Drawing {
  const card = ({ name, label, face }: Tile) => (
    <Box width={14} flexShrink={0} flexDirection="column">
      <Button key={name} label={label} plain onPress={() => pick(name)}>
        <Box flexDirection="column">
          <Svg source={tile(face, name === current ? MARK : '')} alt={name === current ? `${label}, showing now` : label} />
          <Box justifyContent="center">
            <Text dimColor={name !== current} wrap="truncate-end">{label}</Text>
          </Box>
        </Box>
      </Button>
    </Box>
  )
  return (
    <Box gap="sm">
      <Box width="100%" gap="sm">
        {card(OFF_TILE)}
        <Box flexGrow={1} width={0} minWidth={0} overflowX="scroll">
          <Box gap="sm">{TILES.map(card)}</Box>
        </Box>
      </Box>
      <Button key="close" label="Close" role="dismiss" onPress={close} />
    </Box>
  )
}
