import { dots } from '../stars'

/** The same hole, its disk at rest. Pure vector, as a backdrop must be. */
export const STILL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<radialGradient id="haze" cx="0.7" cy="0.36" r="0.7"><stop offset="0" stop-color="#1b3a7c" stop-opacity="0.55"/><stop offset="1" stop-color="#05060f" stop-opacity="0"/></radialGradient>
<linearGradient id="disk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b63c8" stop-opacity="0"/><stop offset="0.3" stop-color="#7db4f5" stop-opacity="0.85"/><stop offset="0.5" stop-color="#eaf4ff"/><stop offset="0.7" stop-color="#6ea2ea" stop-opacity="0.7"/><stop offset="1" stop-color="#2b63c8" stop-opacity="0"/></linearGradient>
<filter id="soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect width="1600" height="1000" fill="#04050d"/><rect width="1600" height="1000" fill="url(#haze)"/>
<g fill="#dbe4ff">${dots(150, 1600, 1000)}</g>
<g transform="translate(1120 360) rotate(-10)">
<ellipse rx="430" ry="62" fill="url(#disk)" filter="url(#soft)" opacity="0.8"/>
<circle r="136" fill="none" stroke="#a9cdf8" stroke-width="22" opacity="0.7" filter="url(#soft)"/>
<circle r="105" fill="#010104"/><circle r="110" fill="none" stroke="#f2f8ff" stroke-width="3" opacity="0.8"/>
<path d="M-420 8C-220 66 220 66 420 8C220 40 -220 40 -420 8Z" fill="url(#disk)" filter="url(#soft)"/>
</g>
</svg>`
