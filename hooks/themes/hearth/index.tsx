import type { Theme } from '..'
import { defineLook } from '../look'
import { STILL } from './still'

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
  name: 'hearth',
  label: 'Hearth',
  mode: 'dark',
  anchors,
  roles: { accent: '#ef8f4c', danger: '#ea5f5a', success: '#8fbf6a', warning: '#e8b552', pro: '#b993ec' },
  glass: 0.78,
  voice: { wave: 'triangle', done: ['G4', 'B4', 'D5'], ask: ['D4', 'G4'], error: ['G3', 'D#3'] },
})

export const hearth: Theme = {
  label: 'Hearth',
  hint: 'embers and slow fire in a dark room',
  look,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Embers glowing in a dark room" />
    </Shader>
  ),
}
