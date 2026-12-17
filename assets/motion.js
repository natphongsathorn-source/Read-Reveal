/* Home-only scroll parallax. Progressive enhancement; never blocks navigation,
   reading, authentication or data operations. No external APIs. */
(() => {
  'use strict';
  const workspace = document.getElementById('rrWorkspace');
  const hero = workspace?.querySelector('.rr-motion-hero');
  const control = document.getElementById('rrMotionControl');
  if (!hero || !control) return;
  const key = 'rr.motion.home.v1';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
  let frame = 0;
  function active() {
    return enabled && !reduced.matches && document.body.dataset.rrPage === 'home' && !document.hidden;
  }
  function render() {
    frame = 0;
    if (!active()) {
      hero.style.removeProperty('--rr-motion-y');
      return;
    }
    const rect = hero.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
    const header = document.querySelector('header.sticky');
    const top = header?.getBoundingClientRect().bottom || 0;
    const distance = Math.min(36, Math.max(0, (top - rect.top + 40) * 0.16));
    hero.style.setProperty('--rr-motion-y', distance.toFixed(2) + 'px');
  }
  function schedule() {
    if (!frame) frame = window.requestAnimationFrame(render);
  }
  function sync() {
    workspace.dataset.motion = enabled && !reduced.matches ? 'on' : 'off';
    control.setAttribute('aria-pressed', String(workspace.dataset.motion === 'on'));
    control.textContent = reduced.matches ? 'ลดการเคลื่อนไหว (ระบบ)' : enabled ? 'ภาพเคลื่อนไหว: เปิด' : 'ภาพเคลื่อนไหว: ปิด';
    control.disabled = reduced.matches;
    if (!active()) hero.style.removeProperty('--rr-motion-y');
    schedule();
  }
  control.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    sync();
  });
  control.hidden = false;
  reduced.addEventListener?.('change', sync);
  window.addEventListener('scroll', () => { if (active()) schedule(); }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-rr-page'] });
  sync();
})();
