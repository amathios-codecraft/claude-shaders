import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#140f0b',
  'surface-1': '#1e1712',
  'surface-2': '#281f19',
  'surface-3': '#322620',
  'text-primary': '#f6f0ec',
  'text-secondary': '#d7ccc6',
  'text-muted': '#b4a79f',
}

export const { look, problems } = defineLook({
  name: 'embers',
  label: 'Embers',
  anchors,
  roles: { accent: '#f29a55', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c49aea' },
  glass: 0.78,
  voice: { wave: 'sine', done: ['G4', 'D5', 'G5'], ask: ['D4', 'G4'], error: ['G3', 'C#3'] },
})

export const embers: Theme = {
  label: 'Embers',
  hint: 'thousands of glowing sparks',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Sparks drifting in the dark" />
    </Shader>
  ),
}
