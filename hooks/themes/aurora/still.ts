/**
 * The same night, standing still: what shows under Reduce Motion, or where the
 * shader can't play. Pure vector, as a backdrop must be.
 */
function stars(): string {
  // A small fixed sequence, so the sky is the same each time.
  let n = 7
  const roll = () => (n = (n * 16807) % 2147483647) / 2147483647
  let out = ''
  for (let i = 0; i < 90; i++) {
    const [x, y, r, o] = [roll() * 1600, roll() * 640, 0.5 + roll() * 0.9, 0.25 + roll() * 0.6]
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" opacity="${o.toFixed(2)}"/>`
  }
  return out
}

export const STILL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#030510"/><stop offset="1" stop-color="#091428"/></linearGradient>
<linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3fc4" stop-opacity="0"/><stop offset="0.55" stop-color="#2f6fb8" stop-opacity="0.28"/><stop offset="0.93" stop-color="#2fd394" stop-opacity="0.62"/><stop offset="1" stop-color="#2fd394" stop-opacity="0"/></linearGradient>
<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a45d6" stop-opacity="0"/><stop offset="0.6" stop-color="#4a55c8" stop-opacity="0.22"/><stop offset="0.92" stop-color="#35b8a0" stop-opacity="0.36"/><stop offset="1" stop-color="#35b8a0" stop-opacity="0"/></linearGradient>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16"/></filter>
</defs>
<rect width="1600" height="1000" fill="url(#night)"/>
<g fill="#cfdcff">${stars()}</g>
<g filter="url(#soft)">
<path fill="url(#far)" d="M-60 90C180 30 330 150 560 110S930 20 1150 90S1480 150 1660 70V430C1480 500 1330 380 1130 420S820 520 580 440S190 380 -60 470Z"/>
<path fill="url(#near)" d="M-60 230C120 170 300 300 520 240S880 150 1090 250S1440 300 1660 210V600C1450 680 1290 560 1080 590S760 690 540 580S140 540 -60 640Z"/>
</g>
<path fill="#060c18" d="M0 800C160 760 260 830 420 790S700 740 860 800S1180 760 1320 790S1500 750 1600 780V1000H0Z"/>
<path fill="#02040a" d="M0 900C200 850 380 920 600 880S1000 910 1200 870S1480 910 1600 880V1000H0Z"/>
</svg>`
