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

/** Traced from the scene by scripts/stills.ts, for its tile in the picker. */
export const FACE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 54" preserveAspectRatio="xMidYMid slice"><filter id="blur" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="0.45"/></filter><rect width="96" height="54" fill="#000000"/><g filter="url(#blur)"><path fill="#03040b" d="M1 0l95 0 0 54-1 0-95 0 0-54zM65 13l-3 2 0 5 7-1 4-1 0-2-3-3z"/><path fill="#040711" d="M1 0l7 0-1 4 1 5-2-1 0 3 2 2-1 3 1 2 3 0 2 2 2-1 0 3 10-1 2-2 1-9 3-4 10 1 2-3 3-1-1-2 2-1 49 0 0 24 0 30-95 0 1-1 0-5-2-2 0-46zM24 4l2 3-2 0 1 2-3-2 0 2-1-2 1-2 2 1-1-1zM64 13l-2 2-1 5 8-1 3 0 1-3-3-3zM67 22l-3 2 3 1 1-1 3 0 1-2z"/><path fill="#050a18" d="M1 0l4 0 1 3-1 16 3 3 0 5-2 1 1 3-1-1-2 1 0 4-3 1 0 2 2-1 0 2-3-1 0-38zM56 0l31 0 0 1 9-1 0 17-3 0 0 2-2-1-1 3 1 2-2 0 1 5-3 2 0 2 4-1 0-2 1 1 2-1 2 2 0 10-5 1 2 1 0 2-2 0 0-2-2 1 1 8 4 1-17 1-16 0 0-4-4 0 4-1-1-2 1-2-2 1 1-4-2 1 1-2-2 0 0-3-3 0 2-1 0-5-3-6-2 2-2 0 2-3-12 2-5-3 2-2 16-5 1-4-2 1 1-1-1-2 3 0 2-5 2-1 0-2-3-1zM64 13l-3 4 0 3 8-1 3 0 1-3-3-3zM71 21l-7 2 2 1 0 1 5-1 1-1zM84 31l-1 2 1 2-2-1 1-2-2 0 0 3-1-1-3 1 1 3-1 0 1 3 3-1 2 1 4-3 1-5zM6 36l1 4 3-1 4 2 2 4 3 1-1 2 2 2 6-2-1-2 3-1-1-2 1-2 1 2 7-1-2-1 2-1 0-2 1 4 10-1 2 5 2-1-1 2 1 4-2 0 1 1-1 2-1 0 1-2-2 2-1-1-40 1-2-1 2-2-1-3 0-6 2-1-2-2z"/><path fill="#070e20" d="M1 0l2 0 0 9 2 1 0 1-2-1 1 4-1 3-3 3 0-20zM65 0l11 0-1 2 5 10 14-1-1-3 2 0 1-3 0 10-9 3 2 2-2 0 0 4-2 2 1 2-2-1-1 2-3 0-1 1 1 2-3-1 2-2-4 1 2 3-3-2 2-3-2-1-2 1 1 2-4-1-7 4 4-4-4-1-3 1 1-1-1-3-22-1 1-2 9-2 2-2 3 0 1-2 3 1 2-6 6-3 0-2 3 0 0-4-1-1-2 1zM64 13l-3 4 0 3 8-1 4-1-1-4zM70 21l-5 1-1 2 2 1 5-1 1-3zM93 32l1 1-2 1 2 1 0 3-3 0-1 2 1-7zM75 34l1 2-3 2 1 4 4-1 0 2 2-1 8 1-2 1 0 2 2 0-1 8-9 0-16-1 2-1 0-2-2 1 2-3 0-11 2-2 6 0 1 3zM44 43l-1 2 4 0 1 5-2 1 0 2-1-2-1 1-2-1-2 3-1-2 2-1-2 0-1 2 0 1-11 0 0-2 5-4 4 1 2-3zM12 45l0 2 5 4 0 3-7 0-4-2 2 0 1-2-1-3z"/><path fill="#0a1631" d="M1 0l1 1-1 13-1 2 0-16zM66 8l5 0 5 5 17 0 0 2-8 4-7 1-3 6-6 3-4 0-3-1-3-4-17 1-3-2 5-3 13-3 1-4 4-4zM64 13l-3 4 0 3 8-1 4-1-1-4zM69 21l-5 1 0 2 4 1 5-3zM79 44l5 2 0 6-4 2-3-1-5 1 1-1-3-3-3 2 0-3 2 1 1-3z"/><path fill="#142c5c" d="M65 9l5 0 4 2 1 3 13 1-4 3-8 2 0 3-4 4-6 1-4-1-4-4-14 1 0-2 3-2 10-2 1-4zM67 12l-3 1-3 4 0 3 6 0 6-1-1-5zM72 20l-9 2 0 2 2 0 0 1 6-1 2-2z"/><path fill="#325287" d="M65 10l4 2 3-1 3 4 9 0 0 1-10 4 0 2-3 3-1-1 3-2 0-2-11 2 1 2 6 2-4 0-3-3-15 0 0-1 11-4 1-4 3-3 3 1-1-1zM66 12l-5 4 0 4 11-1 2-1-2-3 1-2-2 1 1-2-1 1z"/><path fill="#789bc6" d="M74 15l5 1-1 2-4 1 2-1-3-1zM61 17l1 5-10 0-1-1z"/></g></svg>`
