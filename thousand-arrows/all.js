/* The ways back to the page with every game: a home button that's always on screen, and a button on the cards.
   Private copies have no such page, so they show neither */
const HOME_ICON = '<svg width="24" height="24" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="M5 1h2v1h1v1h1v1h1v1h1v1h-1v5H7V8H5v3H2V6H1V5h1V4h1V3h1V2h1z"/></svg>';
const ALL_GAMES = window.LEADERBOARD?.url ? `<a class="all" href="../">${HOME_ICON}All games</a>` : '';
if (ALL_GAMES) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: `
    #over .all{justify-self:center;align-self:center;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 20px;border:3px solid;border-radius:99px;color:inherit;font-weight:700;font-size:17px;line-height:1;text-decoration:none}
    .back{flex:none;width:46px;height:46px;display:grid;place-items:center;border-radius:50%;background:#1d1230;color:#fff8e6;pointer-events:auto;touch-action:manipulation}
    .back:focus-visible,#over .all:focus-visible{outline:3px solid #fff;outline-offset:2px}
    header:not(#hud)>.back{margin-right:8px}header:not(#hud)>h1{margin-right:auto}
    @media(max-width:459px){header:not(#hud)>h1{font-size:min(6vw,27px)}}
    @media(max-width:374px){header:not(#hud)>h1{display:none}}
    #tools .back{width:44px;height:44px;border-radius:14px}#tools .lead{display:flex;gap:8px}` }));
  const back = Object.assign(document.createElement('a'), { className: 'back', href: '../', innerHTML: HOME_ICON });
  back.setAttribute('aria-label', 'All games');
  const pause = document.getElementById('pause');
  if (pause) { // Heat Check and Skiball: beside the pause button
    const lead = Object.assign(document.createElement('div'), { className: 'lead' });
    pause.replaceWith(lead); lead.append(back, pause);
  } else document.querySelector('header').prepend(back);

  let shown = 0;
  new MutationObserver(() => { shown = performance.now(); }).observe(document.getElementById('over'), { childList: true, subtree: true });
  // a tap left over from playing must not leave the game when a card has just opened
  addEventListener('click', (e) => { if (e.target.closest?.('.all') && performance.now() - shown < 500) e.preventDefault(); }, true);
  // a press on either way home is never also a shot, a punch or a swipe
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'keydown'])
    addEventListener(type, (e) => { if (e.target.closest?.('.all,.back')) e.stopImmediatePropagation(); }, { capture: true, passive: true });
}

/* An iPhone turned on its side and back can leave the page pushed up, with its top out of sight.
   After a turn, a scroll of one pixel and back makes it settle, and an open card starts from its top again */
{
  let wide = innerWidth > innerHeight;
  const settle = () => {
    if (document.activeElement?.tagName === 'INPUT') return; // the keyboard is up
    const page = document.documentElement;
    page.style.minHeight = 'calc(100% + 1px)';
    scrollTo(0, 1); scrollTo(0, 0);
    page.style.minHeight = '';
  };
  addEventListener('resize', () => {
    if (innerWidth > innerHeight === wide) return;
    wide = !wide;
    document.getElementById('over').scrollTop = 0;
    for (const ms of [0, 300, 800]) setTimeout(settle, ms);
  });
}
