import type { Theme } from '..'
import { defineLook } from '../look'
import { STILL } from './still'

export const anchors = {
  'surface-0': '#0d0e13',
  'surface-1': '#15171d',
  'surface-2': '#1c1f27',
  'surface-3': '#242731',
  'text-primary': '#f0ede6',
  'text-secondary': '#c7c8cd',
  'text-muted': '#9b9fab',
}

// Neutral greys, so the ink is the only color.
export const { look, problems } = defineLook({
  name: 'ink',
  label: 'Ink',
  anchors,
  roles: { accent: '#8ea6f0', danger: '#ee6a55', success: '#7cc49a', warning: '#e2b054', pro: '#b29af0' },
  glass: 0.76,
  voice: { wave: 'triangle', done: ['D5', 'A5'], ask: ['A4', 'D5'], error: ['D4', 'A#3'] },
})

export const ink: Theme = {
  label: 'Ink',
  hint: 'pale ink swirling on black water',
  look,
  still: STILL,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Pale ink swirling on black water" />
    </Shader>
  ),
}
