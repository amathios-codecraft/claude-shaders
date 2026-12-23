import { makeColors } from '../../make-colors.js'
import type { Theme } from '..'
import { STILL } from './still'

// Night only: the lights need the dark, so the look brings dark mode with it.
export const { theme: colors, problems } = makeColors({
  label: 'Aurora',
  only: 'dark',
  roles: { accent: '#4fc3a1', danger: '#e5616a', success: '#6fcf8a', warning: '#e0a84e', pro: '#a58bf0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a101c',
        'surface-1': '#101828',
        'surface-2': '#162032',
        'surface-3': '#1b263a',
        'text-primary': '#eaf1f8',
        'text-secondary': '#c0ccda',
        'text-muted': '#95a5b8',
      },
    },
  },
})

export const aurora: Theme = {
  label: 'Aurora',
  hint: 'northern lights over a dark ridge',
  look: {
    colors,
    // Any clearer, and muted text drops under 4.5:1 over the amber of waiting.
    backdrop: { scene: 'aurora', glass: { blur: 20, tint: '#0a101c', opacity: 0.76 } },
    overrideColorScheme: 'dark',
  },
  draw: ({ Shader, Svg }, signals) => (
    <Shader module="./sky.ts" values={signals}>
      <Svg source={STILL} alt="Northern lights over a dark ridge" />
    </Shader>
  ),
}
