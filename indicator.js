/* DVG DeepSeek pricing widget. No requests, storage, app data or model changes. */
(function () {
  'use strict';
  const rates = Object.freeze({Flash: [0.006, 0.30, 1.20], Pro: [0.044, 1.32, 3.96]});
  const holidays = [
    ['2026-01-01','2026-01-03'], ['2026-02-15','2026-02-23'],
    ['2026-04-04','2026-04-06'], ['2026-05-01','2026-05-05'],
    ['2026-06-19','2026-06-21'], ['2026-09-25','2026-09-27'],
    ['2026-10-01','2026-10-07'], ['2027-01-01','2027-01-03'],
    ['2027-02-05','2027-02-13'], ['2027-04-03','2027-04-05'],
    ['2027-05-01','2027-05-05'], ['2027-06-09','2027-06-09'],
    ['2027-09-15','2027-09-15'], ['2027-10-01','2027-10-07']
  ];
  const chinaDate = ms => new Date(ms + 8*3600000).toISOString().slice(0,10);
  function state(ms) {
    const d = new Date(ms), day = d.getUTCDay(), hour = d.getUTCHours();
    const date = chinaDate(ms);
    const known = date >= '2026-01-01' && date <= '2027-12-31';
    const holiday = holidays.some(([a,b]) => a <= date && date <= b);
    const peak = day >= 1 && day <= 5 && ((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10)) && !holiday;
    return {peak, holiday, known};
  }
  function nextChange(ms) {
    const current = state(ms).peak;
    const midnight = Math.floor(ms / 86400000)*86400000;
    for (let day=0; day<16; day++) {
      for (const hour of [1,4,6,10]) {
        const candidate = midnight + day*86400000 + hour*3600000;
        if (candidate > ms && state(candidate).peak !== current) return candidate;
      }
    }
    return null;
  }
  function price(model, peak) { return rates[model].map(n => peak ? n : n/2); }
  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = {state, nextChange, price}; return;
  }
  if (typeof document === 'undefined' || window.top !== window) return;
  const ID = 'dvg-deepseek-price-v1';
  const format = new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  function mount() {
    if (!document.body || document.getElementById(ID)) return;
    const host = document.createElement('aside');
    host.id = ID;
    const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)');
    const desktopStyle = 'position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:1000;max-width:calc(100vw - 24px);';
    const mobileStyle = 'position:static;display:block;margin-inline-start:auto;flex:0 1 auto;min-width:0;max-width:100%;';
    function place() {
      if (mobile.matches) {
        const composer = document.querySelector('[data-element-id="chat-space-end-part"]');
        const row = composer?.previousElementSibling;
        // Use the real selector row, never overlay native controls.
        if (!row?.querySelector('[data-element-id="model-picker-menu-button"]') || !row.getClientRects().length) {
          host.style.display = 'none';
          if (!host.isConnected) document.body.appendChild(host);
          return;
        }
        if (host.style.position !== 'static' || host.style.display === 'none') host.style.cssText = mobileStyle;
        if (host.parentElement !== row) row.appendChild(host);
      } else {
        if (host.style.position !== 'fixed' || host.style.display === 'none') host.style.cssText = desktopStyle;
        if (host.parentElement !== document.body) document.body.appendChild(host);
      }
    }
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = '<style>:host{font:12px system-ui;color:#e7edf5}details{background:#192330;border:1px solid #526172;border-radius:10px;box-shadow:0 3px 12px #0004;max-width:min(310px,calc(100vw - 24px));}summary{cursor:pointer;padding:8px 11px;font-weight:650;white-space:normal}section{padding:0 11px 10px;line-height:1.5}table{border-collapse:collapse;width:100%;text-align:right}th,td{padding:3px 5px;border-bottom:1px solid #435061}th:first-child,td:first-child{text-align:left}a{color:#9bd0ff}small{display:block;color:#c3cbd5;margin-top:6px}@media(max-width:767px),(pointer:coarse) and (max-width:1024px){details{max-width:100%;}summary{font-size:11px;padding:5px 7px;overflow-wrap:anywhere}section{max-width:100%;overflow:auto}} </style><details><summary></summary><section><div id="next"></div><table><thead><tr><th>USD / 1M</th><th>Flash</th><th>Pro</th></tr></thead><tbody><tr><td>Cached input</td><td></td><td></td></tr><tr><td>Uncached input</td><td></td><td></td></tr><tr><td>Output</td><td></td><td></td></tr></tbody></table><small id="note"></small><small>Rates verified Dec 13, 2026. Estimates only; direct DeepSeek API, not search/fetch. <a href="https://api-docs.deepseek.com/quick_start/pricing/" target="_blank" rel="noopener noreferrer">Official rates</a></small></section></details>';
    const summary = root.querySelector('summary');
    const next = root.querySelector('#next');
    const note = root.querySelector('#note');
    const rows = [...root.querySelectorAll('tbody tr')];
    function refresh() {
      const now = Date.now(), s = state(now), change = nextChange(now);
      const mins = change === null ? null : Math.max(0,Math.ceil((change-now)/60000));
      const countdown = mins === null ? 'unknown' : mins >= 60 ? Math.floor(mins/60)+'h '+mins%60+'m' : mins+'m';
      summary.textContent = (mobile.matches?'':'DeepSeek · ')+(s.peak?'PEAK':'OFF-PEAK −50%')+(s.known?'':' (estimate)')+' · '+countdown;
      summary.style.color = s.peak ? '#ffaaa4' : '#8ce8b0';
      next.textContent = change === null ? 'Next change unknown' : 'Next '+(s.peak?'off-peak':'peak')+': '+format.format(change);
      const flash=price('Flash',s.peak), pro=price('Pro',s.peak);
      rows.forEach((r,i)=>{r.cells[1].textContent='$'+flash[i].toString();r.cells[2].textContent='$'+pro[i].toString();});
      note.textContent = !s.known ? 'Holiday calendar expired or unavailable. Verify official pricing.' : s.holiday ? 'Chinese public holiday.' : !s.peak && mins !== null && mins <= 15 ? 'Peak pricing starts within 15 minutes.' : 'Both models shown; no chat/model data read.';
    }
    refresh();
    place();
    const timer = setInterval(()=>{
      if (!host.isConnected && !mobile.matches) {clearInterval(timer);return;}
      if (document.getElementById(ID) && document.getElementById(ID) !== host) {clearInterval(timer);return;}
      place();refresh();
    },1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
