import { dots } from '../stars'

/** The same fire, burned down to its coals. Pure vector, as a backdrop must be. */
export const STILL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<defs>
<radialGradient id="glow" cx="0.5" cy="1" r="0.9"><stop offset="0" stop-color="#c2500f" stop-opacity="0.62"/><stop offset="0.45" stop-color="#6a2207" stop-opacity="0.4"/><stop offset="1" stop-color="#1a0b07" stop-opacity="0"/></radialGradient>
<linearGradient id="flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a82c06" stop-opacity="0"/><stop offset="0.6" stop-color="#ee6a14" stop-opacity="0.6"/><stop offset="1" stop-color="#ffc262" stop-opacity="0.9"/></linearGradient>
<filter id="soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="15"/></filter>
</defs>
<rect width="1600" height="1000" fill="#0b0605"/><rect width="1600" height="1000" fill="url(#glow)"/>
<g filter="url(#soft)" fill="url(#flame)">
<path opacity="0.6" d="M-80 1000C-40 860 40 850 60 720C120 790 110 860 170 880C230 850 220 800 260 760C300 830 300 880 380 900C450 880 440 820 500 790C540 850 560 900 640 910C720 890 700 840 750 700C830 780 820 860 880 890C940 870 930 830 980 780C1020 850 1040 890 1110 905C1180 880 1170 830 1230 740C1290 810 1290 870 1350 890C1410 870 1410 820 1460 770C1510 840 1560 870 1680 1000Z"/>
<path d="M-80 1000C0 930 40 900 90 850C130 900 190 930 260 935C330 930 370 900 400 860C450 910 520 940 600 940C690 935 740 890 780 830C830 900 900 935 990 940C1060 935 1110 900 1150 865C1200 910 1260 935 1330 938C1400 930 1450 900 1490 850C1530 900 1590 930 1680 1000Z"/>
</g>
<g fill="#ffb45e">${dots(60, 1600, 640, 220)}</g>
<path fill="#0a0504" d="M0 940C60 915 120 950 190 930S330 950 410 925S560 955 640 932S800 950 880 925S1040 955 1120 930S1290 950 1370 926S1530 950 1600 932V1000H0Z"/>
</svg>`
