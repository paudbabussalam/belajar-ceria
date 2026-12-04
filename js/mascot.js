// Maskot orisinal "Oli si Burung Hantu" (SVG buatan sendiri).
// mood: 'normal' | 'senang' | 'semangat' | 'juara'
export function mascotSVG(mood = 'normal', size = 160) {
  const eyes = mood === 'senang' || mood === 'juara'
    ? `<path d="M70 92 q12 -14 24 0" stroke="#3B2A1A" stroke-width="6" fill="none" stroke-linecap="round"/>
       <path d="M126 92 q12 -14 24 0" stroke="#3B2A1A" stroke-width="6" fill="none" stroke-linecap="round"/>`
    : `<circle cx="82" cy="92" r="22" fill="#fff"/><circle cx="138" cy="92" r="22" fill="#fff"/>
       <circle cx="${mood === 'semangat' ? 86 : 84}" cy="${mood === 'semangat' ? 88 : 94}" r="11" fill="#3B2A1A"/>
       <circle cx="${mood === 'semangat' ? 142 : 140}" cy="${mood === 'semangat' ? 88 : 94}" r="11" fill="#3B2A1A"/>
       <circle cx="88" cy="89" r="4" fill="#fff"/><circle cx="144" cy="89" r="4" fill="#fff"/>`;
  const mouth = mood === 'semangat'
    ? `<path d="M100 118 l10 14 l10 -14 z" fill="#FF9F1C"/><path d="M98 146 q12 8 24 0" stroke="#3B2A1A" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<path d="M100 116 l10 16 l10 -16 z" fill="#FF9F1C"/>`;
  const crown = mood === 'juara'
    ? `<path d="M74 34 l14 18 l22 -26 l22 26 l14 -18 l-6 32 h-60 z" fill="#FFD43B" stroke="#E8A600" stroke-width="3"/>
       <circle cx="110" cy="24" r="5" fill="#FF6B6B"/>`
    : '';
  const wingL = mood === 'senang' || mood === 'juara'
    ? `<path d="M46 130 q-34 -30 -22 -66 q20 30 34 46 z" fill="#8E6BFF"/>`
    : `<path d="M44 120 q-20 30 4 62 q10 -30 14 -50 z" fill="#8E6BFF"/>`;
  const wingR = mood === 'senang' || mood === 'juara'
    ? `<path d="M174 130 q34 -30 22 -66 q-20 30 -34 46 z" fill="#8E6BFF"/>`
    : `<path d="M176 120 q20 30 -4 62 q-10 -30 -14 -50 z" fill="#8E6BFF"/>`;
  return `<svg class="mascot mascot-${mood}" width="${size}" height="${size}" viewBox="0 0 220 220" role="img" aria-label="Oli si burung hantu">
    ${wingL}${wingR}
    <ellipse cx="110" cy="130" rx="68" ry="74" fill="#A88BFF"/>
    <ellipse cx="110" cy="150" rx="40" ry="44" fill="#FFF1D6"/>
    <path d="M128 140 q6 6 0 12 M110 150 q6 6 0 12 M92 140 q6 6 0 12" stroke="#E9C98F" stroke-width="3" fill="none"/>
    <path d="M52 70 l10 -30 l22 24 z" fill="#A88BFF"/><path d="M168 70 l-10 -30 l-22 24 z" fill="#A88BFF"/>
    ${eyes}${mouth}
    <ellipse cx="62" cy="114" rx="9" ry="6" fill="#FF9EBB" opacity=".7"/>
    <ellipse cx="158" cy="114" rx="9" ry="6" fill="#FF9EBB" opacity=".7"/>
    <ellipse cx="90" cy="202" rx="14" ry="6" fill="#FF9F1C"/><ellipse cx="130" cy="202" rx="14" ry="6" fill="#FF9F1C"/>
    ${crown}
  </svg>`;
}
