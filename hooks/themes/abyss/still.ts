import { dots } from '../stars'

/** The same water, standing still. Pure vector, as a backdrop must be. */
export const STILL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c4557"/><stop offset="0.45" stop-color="#062232"/><stop offset="1" stop-color="#02070c"/></linearGradient>
<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd3dc" stop-opacity="0.3"/><stop offset="1" stop-color="#6fd3dc" stop-opacity="0"/></linearGradient>
<radialGradient id="swarm"><stop offset="0" stop-color="#2fc9c6" stop-opacity="0.2"/><stop offset="1" stop-color="#2fc9c6" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>
<rect width="1600" height="1000" fill="url(#water)"/>
<g filter="url(#soft)" fill="url(#beam)"><path d="M940 -60H1010L830 760H640Z"/><path d="M1060 -60H1100L1120 820H1000Z"/><path d="M1160 -60H1230L1480 700H1330Z"/><path d="M820 -60H850L430 620H330Z"/></g>
<ellipse cx="330" cy="400" rx="330" ry="260" fill="url(#swarm)"/><ellipse cx="1310" cy="340" rx="330" ry="260" fill="url(#swarm)"/>
<g fill="#7ff0ea">${dots(120, 1600, 820)}</g>
<path fill="#020609" d="M0 880C190 830 340 900 560 865S980 905 1190 850S1470 890 1600 860V1000H0Z"/>
</svg>`
