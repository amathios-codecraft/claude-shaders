import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0a0d16',
  'surface-1': '#101521',
  'surface-2': '#161c2b',
  'surface-3': '#1c2435',
  'text-primary': '#eceff6',
  'text-secondary': '#c6cbd7',
  'text-muted': '#9fa5b4',
}

export const { look, problems } = defineLook({
  name: 'wind',
  label: 'Wind',
  anchors,
  roles: { accent: '#86aaf5', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#b59cf2' },
  glass: 0.78,
  blur: 2,
  voice: { wave: 'sine', done: ['E5', 'A5', 'B5'], ask: ['B4', 'E5'], error: ['E4', 'A#3'] },
})

export const wind: Theme = {
  label: 'Wind',
  hint: 'silky strokes of moving air',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Pale strokes of wind on night blue" />
    </Shader>
  ),
}
