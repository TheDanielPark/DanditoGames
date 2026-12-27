/* On the Dot: the drawings. The clock's face changes with data-face on the clock: awake, asleep, happy, upset. */
{
  const INK = '#2b1020', line = `stroke="${INK}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"`;
  const bell = (x, tilt) => `<g transform="translate(${x} 92) rotate(${tilt})">
    <path d="M0 0V34" ${line} fill="none"/><path d="M-52 8A52 50 0 0 1 52 8Z" fill="#ffcb2e" ${line}/>
    <path d="M-36 -6A38 36 0 0 1 -8 -32" fill="none" stroke="#fff3b8" stroke-width="8" stroke-linecap="round"/><circle cy="-46" r="9" fill="#ffcb2e" ${line}/></g>`;
  const eye = (x, inner) => `<g transform="translate(${x} 186)">${inner}</g>`;
  const both = (inner) => eye(150, inner) + eye(250, inner);
  document.getElementById('clock').innerHTML = `
  <ellipse cx="200" cy="420" rx="150" ry="9" fill="${INK}" opacity=".35"/>
  <g id="sway"><g id="body">
    <path d="M112 356 84 414M288 356l28 58" stroke="${INK}" stroke-width="36" stroke-linecap="round"/>
    <path d="M112 356 84 414M288 356l28 58" stroke="#ffcb2e" stroke-width="20" stroke-linecap="round"/>
    ${bell(108, -32)}${bell(292, 32)}
    <g id="hammer"><path d="M200 96V52" ${line} fill="none"/><rect x="176" y="30" width="48" height="26" rx="12" fill="#fff8e8" ${line}/></g>
    <circle cx="200" cy="244" r="158" fill="#e5342b" ${line}/>
    <path d="M330 154A158 158 0 0 1 110 374 158 158 0 0 0 330 154Z" fill="#b91f2c"/>
    <path d="M66 210A140 140 0 0 1 132 122" fill="none" stroke="#ff8f7a" stroke-width="12" stroke-linecap="round"/>
    <circle cx="200" cy="244" r="126" fill="#fff8e8" ${line}/>
    <g class="face awake">${both(`<circle r="20" fill="${INK}"/><circle cx="7" cy="-7" r="7" fill="#fff"/>`)}<path d="M180 336q20 16 40 0" fill="none" ${line}/></g>
    <g class="face asleep">${both(`<path d="M-20 0q20 18 40 0" fill="none" ${line}/>`)}<ellipse cx="200" cy="342" rx="10" ry="8" fill="${INK}"/></g>
    <g class="face happy">${both(`<path d="M-20 8q20 -30 40 0" fill="none" ${line}/>`)}<path d="M168 328h64q-4 30 -32 30t-32 -30Z" fill="#b91f2c" ${line}/></g>
    <g class="face upset">${both(`<circle r="22" fill="#fff" ${line}/><circle r="7" fill="${INK}"/>`)}<ellipse cx="200" cy="344" rx="20" ry="14" fill="#b91f2c" ${line}/></g>
    <rect x="76" y="218" width="248" height="96" rx="24" fill="#2b1020"/><rect x="86" y="227" width="228" height="78" rx="16" fill="#47203a"/>
    <g id="digits"></g>
  </g></g>
  <g id="zzz" class="face asleep"><text x="336" y="108">z</text><text x="364" y="70">Z</text></g>`;
  document.getElementById('window').innerHTML = `
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient><clipPath id="pane"><rect x="16" y="12" width="168" height="196" rx="10"/></clipPath></defs>
  <rect x="16" y="12" width="168" height="196" rx="10" fill="url(#sky)"/>
  <g clip-path="url(#pane)"><circle id="sun" cx="126" cy="70" r="26" fill="#fff1b8"/>
  <g fill="#fff" class="stars"><circle cx="44" cy="48" r="3"/><circle cx="70" cy="86" r="2.500"/><circle cx="160" cy="116" r="2.500"/><circle cx="52" cy="124" r="2"/></g>
  <path d="M0 176q40 -34 84 -10t116 -14v70H0Z" fill="${INK}" opacity=".45"/></g>
  <path d="M100 12v196M16 112h168" stroke="#fff8e8" stroke-width="9"/><rect x="16" y="12" width="168" height="196" rx="10" fill="none" stroke="#fff8e8" stroke-width="13"/>
  <rect x="9" y="5" width="182" height="210" rx="16" fill="none" stroke="${INK}" stroke-width="5"/><rect x="2" y="206" width="196" height="20" rx="8" fill="#fff8e8" stroke="${INK}" stroke-width="5"/>`;
}
/* The numbers on the clock. Every character has its own fixed place, so they don't jitter as they change. */
const Digits = (() => {
  const box = document.getElementById('digits'), WIDE = { '.': 22, '−': 38 };
  let old = '';
  return {
    show(str) {
      if (str === old) return;
      if (str.length !== old.length || str.indexOf('.') !== old.indexOf('.') || str[0] === '−' || old[0] === '−') {
        let x = 200 - [...str].reduce((w, c) => w + (WIDE[c] || 43), 0) / 2;
        box.innerHTML = [...str].map((c) => { const w = WIDE[c] || 43, at = x + w / 2; x += w; return `<text x="${at}" y="293">${c}</text>`; }).join('');
      } else for (let i = 0; i < str.length; i++) if (str[i] !== old[i]) box.children[i].textContent = str[i];
      old = str;
    },
    fade(a) { if (box.style.opacity !== String(a)) box.style.opacity = a; },
    color(c) { box.style.setProperty('--lcd', c); },
  };
})();
