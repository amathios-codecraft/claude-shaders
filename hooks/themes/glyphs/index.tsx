import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0c140f',
  'surface-1': '#131e17',
  'surface-2': '#1a281f',
  'surface-3': '#213127',
  'text-primary': '#ecf6f0',
  'text-secondary': '#c6d7cd',
  'text-muted': '#9fb4a8',
}

export const { look, problems } = defineLook({
  name: 'glyphs',
  label: 'Glyph Rain',
  anchors,
  roles: { accent: '#4fd07f', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#a99bf0' },
  glass: 0.76,
  voice: { wave: 'triangle', done: ['A4', 'E5', 'G5'], ask: ['E4', 'G4'], error: ['A3', 'D#3'] },
})

export const glyphs: Theme = {
  label: 'Glyph Rain',
  hint: 'green characters running down the dark',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Green characters falling in the dark" />
    </Shader>
  ),
}
