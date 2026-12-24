import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#140d0a',
  'surface-1': '#1d1410',
  'surface-2': '#261b15',
  'surface-3': '#2e211a',
  'text-primary': '#f7ece2',
  'text-secondary': '#dac7b7',
  'text-muted': '#b5a08e',
}

// A fire is for the dark.
export const { look, problems } = defineLook({
  name: 'flame',
  label: 'Flame',
  anchors,
  roles: { accent: '#ef8f4c', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#b993ec' },
  glass: 0.8,
  voice: { wave: 'triangle', done: ['G4', 'B4', 'D5'], ask: ['D4', 'G4'], error: ['G3', 'D#3'] },
})

export const flame: Theme = {
  label: 'Flame',
  hint: 'tall slow fire from the bottom of the window',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Fire rising from below" />
    </Shader>
  ),
}
