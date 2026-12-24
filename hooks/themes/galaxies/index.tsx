import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0b0b14',
  'surface-1': '#12121e',
  'surface-2': '#191928',
  'surface-3': '#202032',
  'text-primary': '#ececf6',
  'text-secondary': '#c6c6d7',
  'text-muted': '#9f9fb4',
}

export const { look, problems } = defineLook({
  name: 'galaxies',
  label: 'Galaxies',
  anchors,
  roles: { accent: '#98a8f5', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c79af5' },
  glass: 0.66,
  blur: 2,
  voice: { wave: 'bell', done: ['C5', 'G5', 'B5'], ask: ['G4', 'C5'], error: ['C4', 'F#3'] },
})

export const galaxies: Theme = {
  label: 'Galaxies',
  hint: 'turning galaxies that trail their arms',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Spiral galaxies in the dark" />
    </Shader>
  ),
}
