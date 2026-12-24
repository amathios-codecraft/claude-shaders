import { THEMES } from './themes'
import type { DesktopElements, Drawing } from './themes/elements'

/** A thumbnail's size in CSS pixels: low, as other mods may have rows of their own here. */
const WIDTH = 96
const HEIGHT = 56

/** The row /shader opens above the input: a picture of every theme, Off and Close. */
export function picker(
  { Box, Button, Svg, Text }: DesktopElements,
  current: string,
  pick: (name: string) => unknown,
  close: () => void,
): Drawing {
  return (
    <Box gap="sm" flexWrap="wrap" alignItems="center">
      {Object.entries(THEMES).map(([name, { label, still }]) => (
        <Button key={name} label={label} plain onPress={() => pick(name)}>
          <Box flexDirection="column" alignItems="center">
            <Svg source={still} alt={label} width={WIDTH} height={HEIGHT} />
            {name === current ? <Text bold>✓ {label}</Text> : <Text dimColor>{label}</Text>}
          </Box>
        </Button>
      ))}
      <Button key="off" onPress={() => pick('off')}>
        {current === 'off' ? '✓ Off' : 'Off'}
      </Button>
      <Button key="close" label="Close" role="dismiss" onPress={close} />
    </Box>
  )
}
