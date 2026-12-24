import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0f1011',
  'surface-1': '#16181a',
  'surface-2': '#1e2023',
  'surface-3': '#26282b',
  'text-primary': '#ecf0f6',
  'text-secondary': '#c6cdd7',
  'text-muted': '#9fa8b4',
}

// The film has the color, so the panels have none.
export const { look, problems } = defineLook({
  name: 'oilslick',
  label: 'Oil Slick',
  anchors,
  roles: { accent: '#8fb0e8', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#c793ec' },
  glass: 0.8,
  voice: { wave: 'triangle', done: ['D5', 'G5', 'A5'], ask: ['A4', 'D5'], error: ['D4', 'G#3'] },
})

export const oilslick: Theme = {
  label: 'Oil Slick',
  hint: 'a rainbow film on wet asphalt',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A rainbow film on dark asphalt" />
    </Shader>
  ),
}
