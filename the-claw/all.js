/* A way back to the page with every game. Private copies have no such page, so they show nothing */
const ALL_GAMES = window.LEADERBOARD?.url ? '<a class="all" href="../">All games</a>' : '';
{
  document.head.append(Object.assign(document.createElement('style'), { textContent: '.all{justify-self:center;align-self:center;display:inline-flex;align-items:center;min-height:44px;padding:0 18px;color:inherit;font-weight:700;text-underline-offset:4px}' }));
  let shown = 0;
  new MutationObserver(() => { shown = performance.now(); }).observe(document.getElementById('over'), { childList: true, subtree: true });
  // a tap left over from playing must not leave the game when a card has just opened
  addEventListener('click', (e) => { if (e.target.closest?.('.all') && performance.now() - shown < 500) e.preventDefault(); }, true);
  // Enter on the link follows it instead of pressing the card's main button
  addEventListener('keydown', (e) => { if (e.target.closest?.('.all')) e.stopImmediatePropagation(); }, true);
}
