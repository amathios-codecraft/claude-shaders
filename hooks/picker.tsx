import { THEMES } from './themes'
import type { DesktopElements, Drawing } from './themes/elements'

/** What Off shows in place of a scene: plain ground, and a struck-out circle. */
const OFF = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#17181c"/><g fill="none" stroke="#a3a6b0" stroke-width="4" stroke-linecap="round"><circle cx="80" cy="45" r="17"/><path d="M68.5 56.5L91.5 33.5"/></g></svg>`

/** Marks the theme that shows, on its picture: a longer label would be cut short. */
const MARK = `<rect x="3" y="3" width="314" height="174" rx="31" fill="none" stroke="#fff" stroke-width="6"/><circle cx="42" cy="42" r="22" fill="#fff"/><path d="M31 42.5l8 8 14-16" fill="none" stroke="#111318" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`

/** A tile's picture. It has a size of its own, so the app keeps its shape at any width. */
const tile = (svg: string, mark: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><clipPath id="tile"><rect width="320" height="180" rx="34"/></clipPath><g clip-path="url(#tile)">${svg.replace('<svg ', '<svg width="320" height="180" ')}</g>${mark}</svg>`

const TILES = [
  ...Object.entries(THEMES).map(([name, { label, still }]) => ({ name, label, still })),
  { name: 'off', label: 'Off', still: OFF },
]

/** The tiles in threes, so a narrow window breaks them into two even rows. */
const GROUPS = [TILES.slice(0, 3), TILES.slice(3)]

/**
 * The row /shader opens above the input: a tile for every theme and for Off, and Close.
 *
 * The app sets a row that ends in plain buttons as a notice, and lines up what is
 * before them by its text, which a hovered tile shifts. So the tiles are cards in
 * a Box of their own, and only Close is left to the app to place.
 */
export function picker(
  { Box, Button, Svg, Text }: DesktopElements,
  current: string,
  pick: (name: string) => unknown,
  close: () => void,
): Drawing {
  return (
    <Box gap="sm">
      <Box width="100%" flexWrap="wrap" justifyContent="center" gap="sm">
        {GROUPS.map(tiles => (
          <Box flexGrow={1} width={22} gap="sm">
            {tiles.map(({ name, label, still }) => (
              <Box flexGrow={1} width={0} minWidth={0} flexDirection="column">
                <Button key={name} label={label} plain onPress={() => pick(name)}>
                  <Box flexDirection="column">
                    <Svg source={tile(still, name === current ? MARK : '')} alt={name === current ? `${label}, showing now` : label} />
                    <Box justifyContent="center">
                      <Text dimColor={name !== current} wrap="truncate-end">{label}</Text>
                    </Box>
                  </Box>
                </Button>
              </Box>
            ))}
          </Box>
        ))}
      </Box>
      <Button key="close" label="Close" role="dismiss" onPress={close} />
    </Box>
  )
}
