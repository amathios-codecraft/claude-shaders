import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#130c0f',
  'surface-1': '#1d1317',
  'surface-2': '#271b1f',
  'surface-3': '#302227',
  'text-primary': '#f6ecf0',
  'text-secondary': '#d7c6cc',
  'text-muted': '#b49fa7',
}

// Dusk, not day.
export const { look, problems } = defineLook({
  name: 'clouds',
  label: 'Sunset Clouds',
  anchors,
  roles: { accent: '#f0a070', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c79af0' },
  glass: 0.84,
  voice: { wave: 'bell', done: ['F4', 'A4', 'C5'], ask: ['C4', 'F4'], error: ['F3', 'C#3'] },
})

export const clouds: Theme = {
  label: 'Sunset Clouds',
  hint: 'clouds in front of a low evening sun',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="Clouds before a low sun at dusk" />
    </Shader>
  ),
}
