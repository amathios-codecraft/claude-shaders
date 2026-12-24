import type { Theme } from '..'
import { defineLook } from '../look'
import { FACE, STILL } from './still'

export const anchors = {
  'surface-0': '#0f0d13',
  'surface-1': '#16141d',
  'surface-2': '#1e1b26',
  'surface-3': '#26222f',
  'text-primary': '#efecf6',
  'text-secondary': '#cbc6d7',
  'text-muted': '#a59fb4',
}

// After the background of nikon-amathios.dev.
export const { look, problems } = defineLook({
  name: 'hexes',
  label: 'Hexes',
  anchors,
  roles: { accent: '#a08bff', danger: '#ea626a', success: '#6fcb8c', warning: '#e4af52', pro: '#d08bf0' },
  glass: 0.76,
  voice: { wave: 'sine', done: ['F#4', 'C#5', 'F#5'], ask: ['C#4', 'F#4'], error: ['F#3', 'D3'] },
})

export const hexes: Theme = {
  label: 'Hexes',
  hint: 'a dark honeycomb that lights up where work happens',
  look,
  face: FACE,
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./scene.ts" values={signals}>
      <Svg source={STILL} alt="A dark honeycomb, part of it lit violet" />
    </Shader>
  ),
}
