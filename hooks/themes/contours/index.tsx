import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0f0e11',
  'surface-1': '#17161a',
  'surface-2': '#1f1e23',
  'surface-3': '#27262c',
  'text-primary': '#eeecf6',
  'text-secondary': '#c9c6d7',
  'text-muted': '#a39fb4',
}

export const { look, problems } = defineLook({
  name: 'contours',
  label: 'Contours',
  anchors,
  roles: { accent: '#e07fd0', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#a591f5' },
  glass: 0.76,
  voice: { wave: 'triangle', done: ['C5', 'E5', 'B5'], ask: ['G4', 'B4'], error: ['C4', 'F#3'] },
})

export const contours: Theme = {
  label: 'Contours',
  hint: 'a living map in glowing lines',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Glowing lines of equal height" />
    </Shader>
  ),
}
