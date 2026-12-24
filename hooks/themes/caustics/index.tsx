import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#091617',
  'surface-1': '#0e2022',
  'surface-2': '#142b2d',
  'surface-3': '#1a3537',
  'text-primary': '#ecf5f6',
  'text-secondary': '#c6d5d7',
  'text-muted': '#9fb2b4',
}

export const { look, problems } = defineLook({
  name: 'caustics',
  label: 'Caustics',
  anchors,
  roles: { accent: '#4fc4c4', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#8f9cf2' },
  glass: 0.8,
  voice: { wave: 'sine', done: ['A4', 'C#5', 'E5'], ask: ['E4', 'A4'], error: ['A3', 'F3'] },
})

export const caustics: Theme = {
  label: 'Caustics',
  hint: 'sunlight bent into webs under water',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Webs of light on a dark sea floor" />
    </Shader>
  ),
}
