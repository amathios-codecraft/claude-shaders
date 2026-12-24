import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#130d10',
  'surface-1': '#1d1418',
  'surface-2': '#261b21',
  'surface-3': '#2f2229',
  'text-primary': '#f6ecf1',
  'text-secondary': '#d7c6cf',
  'text-muted': '#b49faa',
}

// Dusk, not day.
export const { look, problems } = defineLook({
  name: 'murmuration',
  label: 'Murmuration',
  anchors,
  roles: { accent: '#ec9a63', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c19bee' },
  glass: 0.62,
  blur: 1,
  voice: { wave: 'bell', done: ['D4', 'A4', 'D5'], ask: ['A3', 'D4'], error: ['D3', 'G#2'] },
})

export const murmuration: Theme = {
  label: 'Murmuration',
  hint: 'thousands of birds against the last light',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A flock of birds at dusk" />
    </Shader>
  ),
}
