/* Grammar Maze 2.5 — Duel mode (player vs player).
   Every player answers on their own phone. Each round both duellists get the same grammar question:
   both right -> the swords clash (no damage); one right -> that player hits the other (one heart);
   both wrong -> both swing and miss. A duel ends when a player has no hearts left, or after N rounds (most hearts wins).
   Rooms: same proven stack as Word Race (PeerJS host-authoritative, ntfy fallback) - see duel-net.js. No Firebase.
   The host (teacher / projector) holds the questions and the answers and decides every round.
   Sounds are synthesised live with WebAudio (no recorded samples). © 2026 Amir · Englishia */
(function () {
"use strict";
const DV = "2.5";
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const now = () => performance.now();
const qs = (s, r) => (r || document).querySelector(s);
const qsa = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
const GMD = window.__GMD = { log: [], ver: DV };
function logEv(kind, extra) { GMD.log.push(Object.assign({ k: kind, at: Date.now() }, extra || {})); if (GMD.log.length > 600) GMD.log.splice(0, 200); }

/* ---------- icons (SVG, no emoji) ---------- */
const ICONS = {
  swords: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/><path d="M3 19l2 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.3c2.2.8 3.5 2.9 3.5 5.7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  userx: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16.5 8.5l5 5M21.5 8.5l-5 5"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  musicoff: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M3 3l18 18"/>',
  vol: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  volx: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.6 6.6C3.9 8.4 2.5 12 2.5 12s3.5 7 9.5 7a9.6 9.6 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.5 7.6 3.6 4.5 6.9 4.5c2 0 3.5 1.1 5.1 3 1.6-1.9 3.1-3 5.1-3 3.3 0 5.4 3.1 4.2 6.3C19.5 15.4 12 20 12 20z"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  wifioff: '<path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0M5 12.6a10 10 0 0 1 4.2-2.4M19 12.6a10 10 0 0 0-2.6-1.8M2 8.8a15 15 0 0 1 4.6-2.9M22 8.8A15 15 0 0 0 12 5c-.9 0-1.7.1-2.6.2"/><circle cx="12" cy="20" r="1"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  skip: '<path d="M5 5v14l10-7z"/><path d="M19 5v14"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'
};
function ico(name, size, sw, color) {
  return `<svg class="dl-ico" viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" aria-hidden="true" fill="none" stroke="${color || "currentColor"}" stroke-width="${sw || 2.2}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}
/* ---------- styles ---------- */
const CSS = `
#duel{position:fixed;inset:0;z-index:66;background:radial-gradient(ellipse at 50% 0%,#3a3226 0%,#1b1712 55%,#100d0a 100%);color:var(--ink,#f3ead6);display:flex;flex-direction:column;overflow:hidden;font-family:inherit;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
#duel[hidden]{display:none}
#duel *{box-sizing:border-box}
#duel canvas{direction:ltr}
#duel .dl-top{flex:none;display:flex;align-items:center;gap:10px;min-height:60px;padding:8px 12px 6px 160px;direction:ltr}
#duel .dl-title{font-family:'Metamorphous',Georgia,serif;color:var(--parch,#ead9ae);font-size:clamp(18px,2vw,28px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
#duel .dl-title small{font-family:inherit;color:var(--torch,#f2a33a);font-size:.6em;margin-inline-start:8px;letter-spacing:.06em}
#duel .dl-tools{display:flex;gap:8px;flex:none}
#duel .dl-ib{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:46px;min-height:46px;padding:6px 10px;border-radius:12px;border:1.5px solid var(--line,rgba(234,217,174,.28));background:rgba(0,0,0,.25);color:var(--ink,#f3ead6);font:inherit;font-weight:700;cursor:pointer}
#duel .dl-ib:hover{border-color:var(--torch,#f2a33a)}
#duel .dl-ib.off{opacity:.6}
#duel .dl-ib:focus-visible,#duel button:focus-visible,#duel input:focus-visible{outline:3px solid var(--torch,#f2a33a);outline-offset:2px}
#duel .dl-main{flex:1;min-height:0;overflow:auto;position:relative;-webkit-overflow-scrolling:touch;direction:rtl}
#duel .dl-pop,#duel .dl-conf,#duel .dl-toast{direction:rtl}
#duel .dl-wrap.dl-battle{max-width:1560px;padding-bottom:150px}
#duel .dl-wrap{max-width:1180px;margin:0 auto;padding:10px 16px 24px}
#duel .dl-card{background:rgba(42,49,61,.92);border:1px solid var(--line,rgba(234,217,174,.28));border-radius:18px;padding:18px 20px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
#duel h2{font-family:'Metamorphous',Georgia,serif;font-weight:400;color:var(--parch,#ead9ae);margin:0 0 8px;font-size:clamp(26px,3.2vw,44px)}
#duel h3{margin:0 0 8px;font-size:clamp(17px,1.5vw,22px);color:var(--torch,#f2a33a)}
#duel p{margin:6px 0}
#duel .he{direction:rtl;unicode-bidi:isolate}
#duel .en{direction:ltr;unicode-bidi:isolate}
#duel .muted{color:var(--muted,#b9b09b)}
#duel .dl-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;font:inherit;font-weight:800;font-size:clamp(17px,1.6vw,22px);min-height:56px;padding:12px 22px;border-radius:14px;border:none;background:var(--torch,#f2a33a);color:#1e1406;cursor:pointer}
#duel .dl-btn.sec{background:transparent;color:var(--ink,#f3ead6);border:1.5px solid var(--line,rgba(234,217,174,.28))}
#duel .dl-btn.red{background:var(--blood,#e0574e);color:#fff}
#duel .dl-btn[disabled]{opacity:.45;cursor:not-allowed}
#duel .dl-btn.wide{width:100%}
#duel .dl-row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
#duel .dl-chips{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}
#duel .dl-chip{font:inherit;font-weight:700;font-size:15px;min-height:42px;padding:7px 14px;border-radius:999px;border:1.5px solid var(--line,rgba(234,217,174,.28));background:transparent;color:var(--ink,#f3ead6);cursor:pointer}
#duel .dl-chip.on{background:var(--torch,#f2a33a);color:#1e1406;border-color:var(--torch,#f2a33a)}
#duel .dl-lbl{font-size:14px;color:var(--muted,#b9b09b);margin-top:6px}
/* menu */
#duel .dl-menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:12px}
#duel .dl-menu .dl-btn{min-height:110px;flex-direction:column;font-size:22px}
#duel .dl-menu .dl-btn small{font-weight:600;font-size:15px;opacity:.85}
/* lobby */
#duel .dl-lobby{display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:18px;align-items:start}
#duel .dl-join{text-align:center}
#duel .dl-qr{display:inline-block;position:relative;background:#fff;border-radius:14px;padding:8px;border:none;cursor:zoom-in;line-height:0}
#duel .dl-qr canvas{width:min(250px,60vw);height:auto;image-rendering:pixelated}
#duel .dl-qr .zz{position:absolute;right:6px;bottom:6px;background:#2a313d;color:#fff;border-radius:8px;padding:3px;line-height:0}
#duel .dl-code{font-family:'Metamorphous',Georgia,serif;font-size:clamp(46px,5.4vw,84px);letter-spacing:.08em;color:var(--gold,#ffd04a);direction:ltr;margin:6px 0 0;line-height:1.05}
#duel .dl-url{direction:ltr;font-weight:700;font-size:clamp(15px,1.4vw,20px);color:var(--parch,#ead9ae);word-break:break-all;display:inline-flex;gap:6px;align-items:center}
#duel .dl-players{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:8px}
#duel .dl-pt{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px 8px;border-radius:14px;background:rgba(0,0,0,.25);border:1.5px solid var(--line,rgba(234,217,174,.28));cursor:pointer;font:inherit;color:inherit}
#duel .dl-pt:hover{border-color:var(--torch,#f2a33a)}
#duel .dl-pt.offl{opacity:.5}
#duel .dl-pt .nm{font-weight:800;font-size:17px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#duel .dl-pt .rec{font-size:13px;color:var(--muted,#b9b09b)}
#duel .dl-pt canvas{width:64px;height:64px}
/* popover */
#duel .dl-pop{position:fixed;z-index:94;min-width:250px;max-width:320px;background:#2a313d;border:1.5px solid var(--torch,#f2a33a);border-radius:16px;padding:14px;box-shadow:0 12px 30px rgba(0,0,0,.55)}
#duel .dl-pop .pn{font-weight:800;font-size:20px;margin-bottom:6px}
#duel .dl-pop dl{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:0 0 10px;font-size:15px}
#duel .dl-pop dt{color:var(--muted,#b9b09b)}
#duel .dl-pop dd{margin:0;font-weight:700}
#duel .dl-pop .dl-btn{min-height:46px;font-size:16px;padding:8px 14px}
/* lightbox */
#duel .dl-lb{position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;cursor:zoom-out}
#duel .dl-lb canvas{width:min(78vh,88vw);height:auto;image-rendering:pixelated;background:#fff;border-radius:18px;padding:10px}
#duel .dl-lb .dl-code{font-size:clamp(50px,7vw,110px)}
/* battle (host) */
#duel .dl-battle{display:flex;flex-direction:column;gap:12px;min-height:100%}
#duel .dl-bhead{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#duel .dl-bhead .bt{font-weight:800;font-size:clamp(18px,1.7vw,26px)}
#duel .dl-grid{display:grid;grid-template-columns:repeat(var(--cols,2),minmax(0,1fr));gap:14px}
#duel .dl-mc{background:rgba(0,0,0,.3);border:2px solid var(--line,rgba(234,217,174,.28));border-radius:16px;padding:8px;cursor:zoom-in;font:inherit;color:inherit;text-align:start}
#duel .dl-mc:hover{border-color:var(--torch,#f2a33a)}
#duel .dl-mc canvas{display:block;width:100%;aspect-ratio:16/7;border-radius:10px}
#duel .dl-mc .mq{font-size:clamp(16px,1.35vw,26px);font-weight:700;margin-top:6px;direction:ltr;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#duel .dl-mc .ms{display:flex;justify-content:space-between;font-size:clamp(14px,1.1vw,20px);color:var(--muted,#b9b09b);margin-top:2px}
#duel .dl-focus{display:grid;grid-template-columns:1fr;gap:10px}
#duel .dl-focus canvas.big{display:block;width:100%;height:min(46vh,560px);border-radius:16px;border:2px solid var(--line,rgba(234,217,174,.28))}
#duel .dl-qbox{background:rgba(42,49,61,.92);border:1px solid var(--line,rgba(234,217,174,.28));border-radius:16px;padding:14px 18px}
#duel .dl-qtop{display:flex;justify-content:space-between;align-items:center;gap:12px;color:var(--torch,#f2a33a);font-weight:700;font-size:clamp(15px,1.3vw,20px)}
#duel .dl-q{direction:ltr;text-align:left;font-size:clamp(24px,3vw,56px);font-weight:700;line-height:1.25;margin:6px 0 10px;color:#fff}
#duel .dl-q b{color:var(--gold,#ffd04a)}
#duel .dl-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
#duel .dl-opt{position:relative;direction:ltr;font:inherit;font-weight:800;font-size:clamp(20px,2.3vw,42px);min-height:72px;padding:10px 16px;border-radius:14px;border:3px solid var(--line,rgba(234,217,174,.28));background:#2b3342;color:#fff;text-align:center}
#duel .dl-opt.ok{border-color:var(--moss,#8fbf63);background:#2f4a2a}
#duel .dl-opt.bad{border-color:var(--blood,#e0574e);background:#4a2a2a}
#duel .dl-opt .who{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:4px}
#duel .dl-opt .who span{font-size:clamp(13px,1vw,17px);padding:2px 8px;border-radius:999px;background:rgba(0,0,0,.4)}
#duel .dl-tbar{height:10px;border-radius:999px;background:rgba(0,0,0,.4);overflow:hidden;margin-top:10px}
#duel .dl-tbar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,var(--moss,#8fbf63),var(--gold,#ffd04a));transform-origin:left;transition:none}
#duel .dl-tbar.low i{background:var(--blood,#e0574e)}
#duel .dl-board{display:grid;gap:6px}
#duel .dl-br{display:grid;grid-template-columns:48px 1fr auto;gap:12px;align-items:center;padding:8px 14px;border-radius:12px;background:rgba(0,0,0,.25);font-size:clamp(17px,1.7vw,32px)}
#duel .dl-br .w b{color:var(--gold,#ffd04a);font-size:1.15em}
#duel .dl-br .r{font-weight:800;color:var(--gold,#ffd04a);text-align:center}
#duel .dl-br .n{font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#duel .dl-br.me{outline:2px solid var(--torch,#f2a33a)}
#duel .dl-results{display:grid;gap:8px;margin:8px 0 14px}
#duel .dl-res{padding:10px 14px;border-radius:12px;background:rgba(0,0,0,.25);font-size:clamp(17px,1.7vw,30px)}
#duel .dl-wide{max-width:1400px}
#duel .dl-res b{color:var(--gold,#ffd04a)}
/* join dock */
#duel .dl-dock{position:fixed;right:max(12px,env(safe-area-inset-right,0px));bottom:max(12px,env(safe-area-inset-bottom,0px));z-index:70;display:flex;align-items:center;gap:10px;background:rgba(20,18,14,.92);border:1.5px solid var(--line,rgba(234,217,174,.28));border-radius:16px;padding:8px 10px;direction:ltr}
#duel .dl-dock .dl-qr{padding:4px;border-radius:8px}
#duel .dl-dock .dl-qr canvas{width:92px}
#duel .dl-dock .dc{font-family:'Metamorphous',Georgia,serif;font-size:30px;color:var(--gold,#ffd04a);letter-spacing:.06em}
#duel .dl-dock .du{font-size:14px;font-weight:700;color:var(--parch,#ead9ae);display:flex;gap:4px;align-items:center}
#duel .dl-dock-show{position:fixed;right:12px;bottom:12px;z-index:70}
/* phone */
#duel .dl-phone{max-width:640px;margin:0 auto;padding:6px 12px 18px;display:flex;flex-direction:column;gap:10px}
#duel .dl-phone canvas.mini{display:block;width:100%;height:min(30vh,240px);border-radius:14px;border:1.5px solid var(--line,rgba(234,217,174,.28))}
#duel .dl-hpbar{direction:ltr;display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:800;font-size:17px}
#duel .dl-hpbar .side{display:flex;align-items:center;gap:6px;min-width:0}
#duel .dl-hpbar .side .nm.me{color:var(--gold,#ffd04a)}
#duel .dl-hpbar .side .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:34vw}
#duel .dl-hearts{display:inline-flex;gap:2px;line-height:0}
#duel .dl-phone .dl-q{font-size:clamp(21px,5.6vw,30px);margin:4px 0 8px}
#duel .dl-phone .dl-opts{grid-template-columns:1fr}
#duel .dl-phone .dl-opt{font-size:clamp(20px,5.4vw,28px);min-height:64px;cursor:pointer}
#duel .dl-phone .dl-opt.pick{border-color:var(--torch,#f2a33a);background:#4a3a1f}
#duel .dl-phone .dl-opt[disabled]{cursor:default}
#duel .dl-say{min-height:2.6em;font-weight:800;font-size:clamp(17px,4.4vw,22px);text-align:center}
#duel .dl-say.good{color:var(--moss,#8fbf63)}#duel .dl-say.bad{color:var(--blood,#e0574e)}#duel .dl-say.gold{color:var(--gold,#ffd04a)}
#duel .dl-field{display:flex;flex-direction:column;gap:6px;margin:10px 0}
#duel .dl-field label{font-weight:700}
#duel .dl-field input{font:inherit;font-size:24px;font-weight:800;padding:12px 14px;border-radius:12px;border:2px solid var(--line,rgba(234,217,174,.28));background:#1d232d;color:#fff;min-height:58px}
#duel .dl-field input.code{letter-spacing:.3em;text-align:center;direction:ltr;font-size:30px}
#duel .dl-err{color:#ff8a80;font-weight:700;min-height:1.4em}
#duel .dl-big{font-size:clamp(28px,7vw,46px);font-weight:800;text-align:center;margin:8px 0}
#duel .dl-center{text-align:center}
#duel .dl-notice{max-width:520px;margin:10vh auto 0;text-align:center}
#duel .dl-toast{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:95;background:#2a313d;border:1.5px solid var(--torch,#f2a33a);border-radius:999px;padding:10px 20px;font-weight:800;font-size:18px;box-shadow:0 8px 20px rgba(0,0,0,.5)}
#duel .dl-conf{position:fixed;inset:0;z-index:92;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:16px}
#duel .dl-conf .dl-card{max-width:440px;text-align:center}
#duel .dl-podium{display:flex;justify-content:center;align-items:flex-end;gap:14px;margin:10px 0 18px}
#duel .dl-podium .pd{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:120px}
#duel .dl-podium .blk{width:120px;border-radius:12px 12px 0 0;background:linear-gradient(#f2a33a,#a8661d);display:flex;align-items:flex-start;justify-content:center;font-family:'Metamorphous',Georgia,serif;font-size:40px;color:#1e1406;padding-top:6px}
#duel .dl-podium .pn{font-weight:800;font-size:clamp(17px,1.6vw,24px);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#duel .dl-credit{margin:16px 0 0;font-size:12px;opacity:.7;text-align:center;direction:ltr}
#duel .dl-net{font-size:13px;color:var(--muted,#b9b09b);display:inline-flex;gap:6px;align-items:center}
@media (max-width:820px){
  #duel .dl-top{padding-left:136px}
  #duel .dl-lobby{grid-template-columns:1fr}
  #duel .dl-ib .lbl{display:none}
  #duel .dl-grid{grid-template-columns:1fr}
}
@media (max-width:420px){ #duel .dl-title small{display:none} }
`;
/* ---------- sounds: original WebAudio synthesis, routed through the game's own mixer (AU) so its mute buttons work ---------- */
let OWN = null;   // fallback mixer when the main game's audio is missing
function mixer() {
  try { if (typeof initAudio === "function") initAudio(); } catch (e) {}
  if (typeof AU !== "undefined" && AU && AU.ctx) return { ac: AU.ctx, out: AU.sfx, noiseBuf: AU.noise, sfxOn: AU.sfxOn };
  try {
    if (!OWN) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      const ac = new C(), out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      OWN = { ac, out, noiseBuf: nb, sfxOn: true };
    }
    if (OWN.ac.state !== "running") try { OWN.ac.resume(); } catch (e) {}
    return OWN;
  } catch (e) { return null; }
}
function sOsc(M, type, f, t, dur, vol, o) {
  o = o || {};
  const ac = M.ac, osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
  const a = o.a || .004;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let node = osc;
  if (o.lp || o.hp) { const fl = ac.createBiquadFilter(); fl.type = o.lp ? "lowpass" : "highpass"; fl.frequency.value = o.lp || o.hp; osc.connect(fl); node = fl; }
  node.connect(g); sPan(M, g, o.pan, t, dur).connect(M.out);
  osc.start(t); osc.stop(t + dur + .05);
  return 2;
}
function sNoise(M, t, dur, vol, type, f, o) {
  o = o || {};
  const ac = M.ac, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = M.noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = o.q || .8;
  if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + (o.mid || dur));
  if (o.back) fl.frequency.exponentialRampToValueAtTime(o.back, t + dur);
  const a = o.a || .003;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(fl).connect(g); sPan(M, g, o.pan, t, dur, o.panTo).connect(M.out);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
  return 3;
}
function sPan(M, node, pan, t, dur, panTo) {
  if (pan == null || !M.ac.createStereoPanner) return node;
  const p = M.ac.createStereoPanner(); p.pan.setValueAtTime(pan, t);
  if (panTo != null) p.pan.linearRampToValueAtTime(panTo, t + dur);
  node.connect(p); return p;
}
/* metallic clang: two blades = two sets of inharmonic, slowly beating partials + a bright click + a short scrape */
function clangAt(M, t, f0, vol, pan) {
  let n = 0;
  const parts = [1, 2.32, 3.88, 5.41, 7.13, 9.02];
  parts.forEach((m, i) => {
    const dur = 1.9 / (1 + i * .55);
    n += sOsc(M, "sine", f0 * m * (1 + (Math.random() - .5) * .003), t, dur, vol / (1 + i * .45), { a: .0015, pan });
    n += sOsc(M, "sine", f0 * m * 1.006 + 1.5, t, dur * .85, vol * .5 / (1 + i * .6), { a: .0015, pan });   // slight detune = shimmer
  });
  n += sNoise(M, t, .045, vol * 4, "bandpass", 5200, { q: 1.4, pan });
  return n;
}
const SND = {
  clash() {
    const M = mixer(); if (!M) return logEv("snd", { s: "clash", nodes: 0 });
    const t = M.ac.currentTime + .01; let n = 0;
    n += sNoise(M, t - .005, .16, .12, "bandpass", 500, { to: 2400, q: 1.6 });         // the swing in
    n += clangAt(M, t + .12, 1020, .11, -.25);
    n += clangAt(M, t + .127, 1235, .09, .25);
    n += sOsc(M, "triangle", 240, t + .12, .14, .3, { to: 120 });                     // body knock of the impact
    n += sNoise(M, t + .17, .34, .07, "highpass", 6500, { to: 2600, q: .9 });          // blade scraping along blade
    logEv("snd", { s: "clash", nodes: n, state: M.ac.state });
  },
  miss() {
    const M = mixer(); if (!M) return logEv("snd", { s: "miss", nodes: 0 });
    const t = M.ac.currentTime + .01; let n = 0;
    // two fast blades cutting the air: band-passed noise sweeping up then down, panned across
    n += sNoise(M, t, .42, .5, "bandpass", 320, { to: 2900, mid: .22, back: 450, q: 2.2, a: .2, pan: -.7, panTo: .6 });
    n += sNoise(M, t + .1, .38, .42, "bandpass", 380, { to: 3300, mid: .2, back: 520, q: 2.4, a: .18, pan: .7, panTo: -.6 });
    n += sNoise(M, t + .02, .5, .1, "lowpass", 400, { to: 180, a: .2 });              // air rush
    logEv("snd", { s: "miss", nodes: n, state: M.ac.state });
  },
  hit() {
    const M = mixer(); if (!M) return logEv("snd", { s: "hit", nodes: 0 });
    const t = M.ac.currentTime + .01; let n = 0;
    n += sNoise(M, t, .24, .4, "bandpass", 380, { to: 3000, mid: .16, q: 2, a: .12 });   // swing
    n += sOsc(M, "sine", 150, t + .2, .4, .8, { to: 42 });                              // thud
    n += sNoise(M, t + .2, .2, .55, "lowpass", 1100, { to: 160 });
    n += sOsc(M, "square", 2350, t + .2, .07, .05, { lp: 5000 });                       // armour clink
    n += sOsc(M, "square", 3110, t + .21, .05, .035, { lp: 6000 });
    n += sOsc(M, "triangle", 520, t + .3, .3, .09, { to: 230 });                        // "ouch" drop
    logEv("snd", { s: "hit", nodes: n, state: M.ac.state });
  },
  tick() { const M = mixer(); if (!M) return; sNoise(M, M.ac.currentTime, .04, .12, "highpass", 5000); sOsc(M, "sine", 1600, M.ac.currentTime, .05, .05); logEv("snd", { s: "tick" }); },
  round() { const M = mixer(); if (!M) return; const t = M.ac.currentTime; sOsc(M, "triangle", 392, t, .2, .14); sOsc(M, "triangle", 587, t + .09, .3, .12); logEv("snd", { s: "round" }); },
  pick() { const M = mixer(); if (!M) return; sOsc(M, "sine", 880, M.ac.currentTime, .09, .1); },
  join() { const M = mixer(); if (!M) return; const t = M.ac.currentTime; sOsc(M, "sine", 660, t, .12, .1); sOsc(M, "sine", 990, t + .08, .16, .1); logEv("snd", { s: "join" }); },
  win() { try { if (typeof sfx !== "undefined" && sfx.fanfare && AU.ctx) { sfx.fanfare(); logEv("snd", { s: "win" }); return; } } catch (e) {}
    const M = mixer(); if (!M) return; const t = M.ac.currentTime; [523, 659, 784, 1046].forEach((f, i) => sOsc(M, "triangle", f, t + i * .12, .4, .12)); logEv("snd", { s: "win" }); },
  lose() { const M = mixer(); if (!M) return; const t = M.ac.currentTime; [392, 349, 311, 262].forEach((f, i) => sOsc(M, "triangle", f, t + i * .18, .45, .1, { lp: 1400 })); logEv("snd", { s: "lose" }); }
};
GMD.snd = SND;

/* music: the maze's own score, per device. Stored separately so a phone can mute only itself. */
let MUSIC_ON = LS.get("gm-duel-music", true) !== false;
let SFX_ON = LS.get("gm-duel-sfx", true) !== false;
function applyMix() {
  try {
    if (typeof AU === "undefined") return;
    AU.musicOn = MUSIC_ON; AU.sfxOn = SFX_ON;
    if (AU.ctx) { AU.music.gain.setTargetAtTime(MUSIC_ON ? .5 : 0, AU.ctx.currentTime, .1); AU.sfx.gain.setTargetAtTime(SFX_ON ? 1 : 0, AU.ctx.currentTime, .05); }
    if (typeof setToggle === "function") { const mb = document.getElementById("musicBtn"), sb = document.getElementById("sfxBtn"); const lab = b => b.textContent.replace(/^\u2715\s*/, "").replace(/\s+/g, " ").trim();   // the maze's own label, unchanged
      if (mb) setToggle(mb, MUSIC_ON, lab(mb)); if (sb) setToggle(sb, SFX_ON, lab(sb)); }
  } catch (e) {}
  if (OWN) OWN.out.gain.value = SFX_ON ? .9 : 0;
}
let MUSIC_KIND = "", MUSIC_PENDING = "";
function music(kind) {
  if (kind === MUSIC_KIND) return;
  try {
    if (typeof AU === "undefined" || typeof setMusic !== "function") return;
    if (!AU.ctx) { MUSIC_PENDING = kind; return; }
    MUSIC_KIND = kind; MUSIC_PENDING = "";
    if (kind === "off") { stopMusic(.5); return; }
    AU.battle = false;
    if (kind === "fight") { AU.intensity = .55; setMusic("maze"); }
    else if (kind === "victory") setMusic("victory");
    else setMusic("menu");
    logEv("music", { m: kind });
  } catch (e) {}
}
/* browsers start audio only after a tap: start the waiting music on the first one */
["pointerdown", "keydown"].forEach(ev => document.addEventListener(ev, () => { if (D.open && MUSIC_PENDING) setTimeout(() => { if (MUSIC_PENDING) music(MUSIC_PENDING); }, 30); }, { passive: true }));
/* ---------- arena: two knights facing each other in the stone tunnel (canvas) ---------- */
const SIDE_COL = ["#3d7be0", "#f08a2b"];
const AVATAR_COLS = ["#3d7be0", "#f08a2b", "#8fbf63", "#c065d6", "#e0574e", "#3fb7b0", "#d9b13b", "#7f8cff"];
const ANIM_MS = 1650;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mixCol(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k), g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k), bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
const BG_CACHE = new Map();
function arenaBg(W, H) {
  const key = W + "x" + H;
  if (BG_CACHE.has(key)) return BG_CACHE.get(key);
  if (BG_CACHE.size > 24) BG_CACHE.clear();
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), R = rng(7 + W * 3 + H);
  const floorY = H * .74;
  g.fillStyle = "#2b2119"; g.fillRect(0, 0, W, H);
  const bh = Math.max(8, H * .085), bw = bh * 2.3, pal = ["#5d4330", "#6a4c35", "#57402e", "#71533a", "#634631", "#4f3a2a"];
  for (let row = 0, y = 0; y < floorY; row++, y += bh) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < W; x += bw) {
      g.fillStyle = pal[Math.floor(R() * pal.length)];
      const m = Math.max(1.5, bh * .08);
      g.fillRect(x + m, y + m, bw - 2 * m, bh - 2 * m);
      g.fillStyle = "rgba(255,230,190,.07)"; g.fillRect(x + m, y + m, bw - 2 * m, Math.max(1, bh * .12));
      g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x + m, y + bh - m - Math.max(1, bh * .12), bw - 2 * m, Math.max(1, bh * .12));
      if (R() < .12) { g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = Math.max(1, bh * .04); g.beginPath(); g.moveTo(x + bw * .3, y + bh * .2); g.lineTo(x + bw * .45, y + bh * .55); g.lineTo(x + bw * .4, y + bh * .8); g.stroke(); }
    }
  }
  const fg = g.createLinearGradient(0, floorY, 0, H); fg.addColorStop(0, "#47372a"); fg.addColorStop(1, "#1d1610");
  g.fillStyle = fg; g.fillRect(0, floorY, W, H - floorY);
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = Math.max(1, H * .004);
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(W / 2 + i * W * .03, floorY); g.lineTo(W / 2 + i * W * .16, H); g.stroke(); }
  for (let k = 1; k < 5; k++) { const y = floorY + (H - floorY) * Math.pow(k / 5, 1.6); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const vg = g.createRadialGradient(W / 2, H * .55, H * .2, W / 2, H * .55, Math.max(W, H) * .75);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.72)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  BG_CACHE.set(key, c);
  return c;
}
function torch(g, x, y, s, t, seed) {
  g.fillStyle = "#2a1d12"; g.fillRect(x - 3 * s, y, 6 * s, 26 * s);
  g.fillStyle = "#4a3320"; g.fillRect(x - 6 * s, y - 2 * s, 12 * s, 6 * s);
  const fl = 1 + .12 * Math.sin(t * .013 + seed) + .08 * Math.sin(t * .031 + seed * 2);
  g.save(); g.globalCompositeOperation = "lighter";
  const rg = g.createRadialGradient(x, y - 10 * s, 2, x, y - 10 * s, 120 * s * fl);
  rg.addColorStop(0, "rgba(255,170,60,.45)"); rg.addColorStop(1, "rgba(255,120,30,0)");
  g.fillStyle = rg; g.beginPath(); g.arc(x, y - 10 * s, 120 * s * fl, 0, Math.PI * 2); g.fill();
  g.restore();
  g.fillStyle = "#ff9a2a"; g.beginPath(); g.ellipse(x, y - 9 * s, 6 * s * fl, 13 * s * fl, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffe08a"; g.beginPath(); g.ellipse(x, y - 6 * s, 3 * s, 7 * s * fl, 0, 0, Math.PI * 2); g.fill();
}
function heartPath(g, x, y, r) {
  g.beginPath(); g.moveTo(x, y + r * .9);
  g.bezierCurveTo(x - r * 1.6, y - r * .1, x - r * .9, y - r * 1.25, x, y - r * .45);
  g.bezierCurveTo(x + r * .9, y - r * 1.25, x + r * 1.6, y - r * .1, x, y + r * .9); g.closePath();
}
function hearts(g, cx, y, r, n, max, flashLost) {
  const gap = r * 2.5, x0 = cx - gap * (max - 1) / 2;
  for (let i = 0; i < max; i++) {
    heartPath(g, x0 + i * gap, y, r);
    if (i < n) { g.fillStyle = "#e0413a"; g.fill(); g.lineWidth = Math.max(1, r * .18); g.strokeStyle = "#5a1410"; g.stroke(); }
    else { g.fillStyle = flashLost && i === n ? "rgba(255,80,60,.6)" : "rgba(0,0,0,.45)"; g.fill(); g.lineWidth = Math.max(1, r * .16); g.strokeStyle = "rgba(234,217,174,.5)"; g.stroke(); }
  }
}
/* one knight; local units: ~100 tall, forward = +x, origin at the feet */
function knight(g, x, y, s, dir, col, P) {
  const fl = P.flash || 0, C = c => fl > 0 ? mixCol(c, "#ff3b30", fl * .75) : c;
  g.save(); g.translate(x, y); g.scale(dir * s, s);
  g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.ellipse(0, 0, 26, 5, 0, 0, Math.PI * 2); g.fill();
  if (P.down) { g.rotate(-P.down * 1.4); }
  g.translate(P.lean || 0, P.bob || 0);
  // back leg, front leg
  g.fillStyle = C("#6d7280"); g.fillRect(-12, -34, 9, 30); g.fillRect(3 + (P.step || 0), -34, 9, 30);
  g.fillStyle = C("#2c2620"); g.fillRect(-14, -6, 13, 6); g.fillRect(2 + (P.step || 0), -6, 15, 6);
  // shield (behind)
  g.fillStyle = C(mixCol(col, "#000000", .25)); g.beginPath(); g.moveTo(-26, -66); g.lineTo(-6, -66); g.lineTo(-6, -46); g.quadraticCurveTo(-8, -32, -16, -28); g.quadraticCurveTo(-24, -32, -26, -46); g.closePath(); g.fill();
  g.strokeStyle = C("#d9c48f"); g.lineWidth = 2; g.stroke();
  // torso
  g.fillStyle = C("#aeb4bf"); g.fillRect(-12, -72, 24, 10);
  g.fillStyle = C(col); g.beginPath(); g.moveTo(-13, -66); g.lineTo(13, -66); g.lineTo(15, -32); g.lineTo(-15, -32); g.closePath(); g.fill();
  g.fillStyle = C("#ead9ae"); g.fillRect(-2, -62, 4, 22); g.fillRect(-8, -55, 16, 4);
  g.fillStyle = C("#3b2a1a"); g.fillRect(-15, -39, 30, 4);
  // head
  g.fillStyle = C("#c3c9d2"); g.beginPath(); g.arc(2, -82, 12, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C("#59606b"); g.lineWidth = 2; g.stroke();
  g.fillStyle = "#15130f"; g.fillRect(5, -85, 9, 3.4); g.fillRect(9, -85, 2.2, 9);
  g.fillStyle = C(col); g.beginPath(); g.moveTo(0, -93); g.quadraticCurveTo(-10, -100, -20, -86); g.quadraticCurveTo(-10, -92, -2, -88); g.closePath(); g.fill();
  // sword arm
  g.save(); g.translate(4, -62); g.rotate(P.arm == null ? -.9 : P.arm);
  g.fillStyle = C("#9aa1ad"); g.fillRect(0, -3.5, 16, 7);
  g.fillStyle = C("#6b4a32"); g.beginPath(); g.arc(16, 0, 4.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#c9a227"; g.fillRect(18, -7, 3, 14);
  const bl = g.createLinearGradient(0, -2, 0, 2); bl.addColorStop(0, "#ffffff"); bl.addColorStop(.5, "#c8d0da"); bl.addColorStop(1, "#7d8796");
  g.fillStyle = bl; g.beginPath(); g.moveTo(21, -2.2); g.lineTo(60, -1.2); g.lineTo(66, 0); g.lineTo(60, 1.2); g.lineTo(21, 2.2); g.closePath(); g.fill();
  g.restore();
  g.restore();
}
/* arm angle (rad, 0 = straight forward, negative = up) */
const A_GUARD = -.9, A_UP = -2.25, A_STRIKE = .32, A_MEET = -.32, A_THRU = 1.0, A_HIGH = -1.75;
function lerp(a, b, k) { return a + (b - a) * k; }
function poses(kind, hitter, e, W, s, gapPx) {
  // returns [poseA, poseB] and extra effect info
  const reach = (4 + 66 * Math.cos(A_MEET)) * s;
  const meetLunge = Math.max(0, gapPx / 2 - reach) / s;
  const hitLunge = Math.max(0, gapPx - 16 * s - (4 + 66 * Math.cos(A_STRIKE)) * s) / s;
  const out = [{}, {}];
  const kA = ease(e / 300), kB = ease((e - 300) / 180), kD = ease((e - 950) / 550);
  for (let i = 0; i < 2; i++) {
    const P = out[i];
    let lungeMax, armEnd;
    if (kind === "clash") { lungeMax = meetLunge; armEnd = A_MEET; }
    else if (kind === "miss") { lungeMax = meetLunge * .35; armEnd = A_THRU; }
    else { lungeMax = i === hitter ? hitLunge : meetLunge * .2; armEnd = i === hitter ? A_STRIKE : .55; }
    let lean = lungeMax * kA, arm = lerp(A_GUARD, A_UP, kA);
    if (e >= 300) arm = lerp(A_UP, armEnd, kB);
    if (kind === "miss" && e > 480) { arm = lerp(A_THRU, A_THRU + .25, ease((e - 480) / 300)); lean = lungeMax + 6 * Math.sin(clamp((e - 480) / 400, 0, 1) * Math.PI); }
    if (kind === "clash" && e > 480 && e < 950) { const b = (e - 480) / 470; lean = lungeMax - 7 * Math.sin(b * Math.PI); arm = A_MEET - .18 * Math.sin(b * Math.PI * 3) * (1 - b); }
    if (kind === "hit" && i !== hitter && e > 480 && e < 1100) { const b = (e - 480) / 620; lean = lungeMax - 22 * Math.sin(Math.min(1, b * 1.6) * Math.PI / 2) * (1 - Math.max(0, b - .6) * 2.5); P.flash = Math.max(0, 1 - b * 1.4); arm = .55 + .3 * Math.sin(b * Math.PI); }
    if (e >= 950) { lean = lerp(lean, 0, kD); arm = lerp(arm, A_GUARD, kD); }
    P.lean = lean; P.arm = arm; P.step = lean > 4 ? Math.min(6, lean * .3) : 0;
  }
  return out;
}
const ARENA = new WeakMap();
/* draw one duel. V: {names, hp, max, me, res:{n,k,h,f}, win, ans, ph, ko} */
function drawArena(cv, V, t) {
  if (!cv || !cv.isConnected) return;
  const r = cv.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext("2d");
  try { g.direction = "ltr"; } catch (e) {}
  let st = ARENA.get(cv); if (!st) { st = { n: -1, start: -1e9, seed: 1 }; ARENA.set(cv, st); }
  const res = V && V.res;
  if (res && res.n !== st.n) { st.n = res.n; st.start = t; st.seed = (res.n * 7919 + 13) >>> 0; st.kind = res.k; st.hitter = res.h; if (res.ra != null) st.start = t - res.ra; }
  const e = t - st.start, anim = e >= 0 && e < ANIM_MS && st.kind;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // shake on a hit
  if (anim && st.kind === "hit" && e > 470 && e < 720) { const k = (720 - e) / 250 * H * .012; g.translate((Math.random() - .5) * k, (Math.random() - .5) * k); }
  g.drawImage(arenaBg(W, H), 0, 0);
  const s = H * .0042, ts = H * .0035;
  torch(g, W * .07, H * .3, ts, t, 1); torch(g, W * .93, H * .3, ts, t, 4);
  const feet = H * .9, xA = W * .5 - Math.min(W * .17, H * .36), xB = W - xA, gap = xB - xA;
  const names = (V && V.names) || ["", ""], hp = (V && V.hp) || [3, 3], max = (V && V.max) || 3;
  let P = [{}, {}];
  if (anim) P = poses(st.kind, st.hitter, e, W, s, gap);
  for (let i = 0; i < 2; i++) {
    if (!anim) { P[i].bob = Math.sin(t / 520 + i * 2) * 1.2; P[i].arm = A_GUARD + Math.sin(t / 700 + i) * .05; if (V && V.ph === "q" && V.ans && V.ans[i]) P[i].arm = -1.35; }
    if (V && V.win != null && V.ph === "done" && !anim) {
      if (V.win === i) { P[i].arm = A_HIGH + Math.sin(t / 180) * .12; P[i].bob = -Math.abs(Math.sin(t / 260)) * 6; }
      else if (V.win !== -1) { if (hp[i] <= 0) P[i].down = 1; else { P[i].arm = .9; P[i].bob = 6; } }
    }
  }
  // motion trails for a miss
  if (anim && st.kind === "miss" && e > 300 && e < 900) {
    g.save(); g.globalAlpha = .45 * (1 - (e - 300) / 600); g.strokeStyle = "#e6f0ff"; g.lineWidth = H * .012; g.lineCap = "round";
    [[xA, 1], [xB, -1]].forEach(([x, d], i) => { const L = P[i].lean * s; g.beginPath(); g.arc(x + d * (L + 4 * s), feet - 62 * s, 62 * s, d > 0 ? -.75 : Math.PI - A_THRU - .15, d > 0 ? A_THRU + .15 : Math.PI + .75, false); g.stroke(); });
    g.restore();
  }
  knight(g, xA, feet, s, 1, SIDE_COL[0], P[0]);
  knight(g, xB, feet, s, -1, SIDE_COL[1], P[1]);
  // impact effects
  if (anim && e > 470) {
    const k = e - 470, R2 = rng(st.seed);
    let ix = W / 2, iy = feet - 62 * s - 66 * s * Math.sin(A_MEET) * -1, colA = "255,220,120";
    if (st.kind === "hit") { const def = 1 - st.hitter; ix = (def === 0 ? xA : xB) + (def === 0 ? 8 : -8) * s; iy = feet - 55 * s; colA = "255,110,70"; }
    if (st.kind !== "miss" && k < 650) {
      g.save(); g.globalCompositeOperation = "lighter";
      const fr = k < 120 ? k / 120 : 1, fa = Math.max(0, 1 - k / 260);
      const rg = g.createRadialGradient(ix, iy, 1, ix, iy, H * .16 * fr + 2); rg.addColorStop(0, `rgba(255,255,255,${.9 * fa})`); rg.addColorStop(1, "rgba(255,200,80,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(ix, iy, H * .16 * fr + 2, 0, Math.PI * 2); g.fill();
      const N = st.kind === "clash" ? 30 : 16;
      for (let i = 0; i < N; i++) {
        const a = -Math.PI * (.05 + .9 * R2()) - (st.kind === "hit" ? 0 : 0), v = H * (.5 + R2() * .9) / 1000, tt = k;
        const px = ix + Math.cos(a) * v * tt * (R2() < .5 ? 1 : -1), py = iy + Math.sin(a) * v * tt + .0000009 * H * tt * tt;
        const al = Math.max(0, 1 - tt / (420 + R2() * 230));
        g.strokeStyle = `rgba(${colA},${al})`; g.lineWidth = Math.max(1, H * .006);
        g.beginPath(); g.moveTo(px, py); g.lineTo(px - Math.cos(a) * H * .02, py - Math.sin(a) * H * .02); g.stroke();
      }
      g.restore();
    }
    if (st.kind === "miss" && k < 600) {
      g.fillStyle = `rgba(170,150,120,${.35 * (1 - k / 600)})`;
      [xA, xB].forEach(x => { for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + (i - 1.5) * 12 * s, feet - 2 * s - k * .02 * s, (4 + k * .02) * s, 0, Math.PI * 2); g.fill(); } });
    }
    if (st.kind === "hit" && k < 1000) {
      const def = 1 - st.hitter, x = def === 0 ? xA : xB;
      g.save(); g.globalAlpha = Math.max(0, 1 - k / 1000); g.fillStyle = "#ff5a4f"; g.font = `800 ${Math.round(H * .085)}px system-ui,sans-serif`; g.textAlign = "center";
      g.fillText("-1", x, feet - 112 * s - k * .05 * s); g.restore();
    }
  }
  // banner
  if (anim && e > 440) {
    const k = e - 440, sc = k < 160 ? .6 + .55 * (k / 160) : k < 260 ? 1.15 - .15 * ((k - 160) / 100) : 1, al = e > 1350 ? Math.max(0, 1 - (e - 1350) / 300) : 1;
    const txt = st.kind === "clash" ? "CLASH!" : st.kind === "hit" ? "HIT!" : "MISS!";
    const col = st.kind === "clash" ? "#ffd04a" : st.kind === "hit" ? "#ff5a4f" : "#b9d4ff";
    g.save(); g.globalAlpha = al; g.translate(W / 2, H * .3); g.scale(sc, sc);
    g.font = `400 ${Math.round(H * .15)}px Metamorphous,Georgia,serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = H * .018; g.strokeStyle = "rgba(20,12,4,.85)"; g.strokeText(txt, 0, 0); g.fillStyle = col; g.fillText(txt, 0, 0);
    g.restore();
  }
  // names + hearts + ready marks
  const fs = Math.round(clamp(H * .068, 11, 40));
  for (let i = 0; i < 2; i++) {
    const x = i ? xB : xA;
    g.font = `800 ${fs}px system-ui,"Segoe UI",Arial,sans-serif`; g.textAlign = "center"; g.textBaseline = "alphabetic";
    let nm = names[i] || ""; while (nm.length > 2 && g.measureText(nm).width > W * .4) nm = nm.slice(0, -1);
    if (nm !== (names[i] || "")) nm += "…";
    g.lineWidth = fs * .22; g.strokeStyle = "rgba(0,0,0,.75)"; g.strokeText(nm, x, H * .1); g.fillStyle = V && V.me === i ? "#ffd04a" : "#f3ead6"; g.fillText(nm, x, H * .1);
    const lostNow = anim && st.kind === "hit" && 1 - st.hitter === i && e > 470 && e < 1200 && Math.floor(e / 120) % 2 === 0;
    hearts(g, x, H * .1 + fs * .9, clamp(H * .028, 5, 18), Math.max(0, hp[i]), max, lostNow);
    if (V && V.ph === "q" && V.ans && V.ans[i] && !anim) {
      const bx = x, by = feet - 122 * s, bw2 = fs * 3.4, bh2 = fs * 1.25;
      g.fillStyle = "rgba(234,217,174,.95)"; g.beginPath(); g.roundRect ? g.roundRect(bx - bw2 / 2, by - bh2 / 2, bw2, bh2, bh2 / 2) : g.rect(bx - bw2 / 2, by - bh2 / 2, bw2, bh2); g.fill();
      g.fillStyle = "#1e1406"; g.font = `800 ${Math.round(fs * .7)}px system-ui,sans-serif`; g.textBaseline = "middle"; g.fillText("READY", bx, by + 1);
    }
  }
}
/* small knight portrait for the lobby tiles */
function drawAvatar(cv, col) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = 64 * dpr; cv.width = W; cv.height = W;
  const g = cv.getContext("2d"); g.clearRect(0, 0, W, W);
  g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); g.fill();
  knight(g, W * .47, W * 1.02, W * .0105, 1, col, { arm: -1.3 });
}
/* ---------- state ---------- */
const D = { open: false, view: "", vkey: "", upd: null, canvases: [], toastT: 0, pop: null };
let H = null;   // host (teacher / projector)
let P = null;   // player (phone)
const REV_MS = 2700;
const TIMERS = { veryeasy: 25, easy: 20, normal: 15, hard: 12, veryhard: 10, nightmare: 8 };
const BOT_ACC = { veryeasy: .55, easy: .6, normal: .62, hard: .65, veryhard: .68, nightmare: .7 };
const BOT_NAME = "Goblin";
const MODES = { all: ["כל הכיתה בזוגות", "Everyone in pairs"], arena: ["דו-קרב אחד מול הכיתה", "One duel, the class watches"] };
const WHY = { ko: "נוקאאוט", hp: "לפי לבבות", draw: "תיקו", forfeit: "יצא מהמשחק" };
const URLP = new URLSearchParams(location.search);
function lvl(k) { return (typeof LEVELS !== "undefined" && LEVELS[k]) || { label: k, he: k, q: [2, 3] }; }
function levelKeys() { return typeof LEVELS !== "undefined" ? Object.keys(LEVELS) : ["normal"]; }
function cleanName(s) { return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16); }
function shortPath() { try { if (typeof mpShortPath === "function") return mpShortPath(); } catch (e) {} return location.pathname; }
function joinURL(code) { return location.origin + shortPath() + "?duel=" + code; }
function joinShown(code) { return joinURL(code).replace(/^https?:\/\//, ""); }
function digits(code) { return String(code).slice(0, 3) + " " + String(code).slice(3); }
function hhmm(ts) { const d = new Date(ts); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
function shuf(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function promptHTML(t) { return String(t || "").split("___").map(esc).join("<b>___</b>"); }

/* questions: the menu's topics and question types, at the duel's difficulty. Packed like the classic multiplayer. */
function buildDeck(level) {
  let pool = [];
  try {
    const custom = typeof parseCustom === "function" ? parseCustom(settings.customText).out : [];
    if (settings.custom === "only" && custom.length >= 4) pool = custom;
    else {
      const all = BANK.filter(q => settings.topics.has(q[0]) && settings.types.has(q[6]));
      let [lo, hi] = lvl(level).q;
      for (;;) { pool = all.filter(q => q[5] >= lo && q[5] <= hi); if (pool.length >= 12 || (lo <= 1 && hi >= 5)) break; lo = Math.max(1, lo - 1); hi = Math.min(5, hi + 1); }
      if (pool.length < 6) pool = BANK.filter(q => q[5] >= lvl(level).q[0] - 1 && q[5] <= lvl(level).q[1] + 1);
      if (settings.custom === "mix") pool = pool.concat(custom);
    }
  } catch (e) { pool = []; }
  const seen = new Set(), out = [];
  shuf(pool.slice()).forEach(q => { const k = q[1] + "|" + q[2]; if (seen.has(k)) return; seen.add(k); const p = mpPack(q); if (p) out.push(p); });
  return out;
}
function deckSize(level) { try { return buildDeck(level).length; } catch (e) { return 0; } }

/* ================= HOST ================= */
function hostCreate() {
  const saved = LS.get("gm-duel-set", {});
  H = {
    code: String(100000 + Math.floor(Math.random() * 900000)), net: null, status: "connecting",
    players: new Map(), banned: new Set(), nextPid: 1, mid: 1,
    set: { mode: saved.mode === "arena" ? "arena" : "all", level: LEVELS[saved.level] ? saved.level : (settings.level || "normal"), hits: [3, 4, 5].includes(saved.hits) ? saved.hits : 3, rounds: [5, 7, 10].includes(saved.rounds) ? saved.rounds : 7, timer: [0, 10, 15, 20, 30].includes(saved.timer) ? saved.timer : 0 },
    ph: "lobby", battle: 0, matches: [], played: new Set(), queue: [], deck: [], dp: 0, focus: null,
    dock: LS.get("gm-duel-dock", true) !== false, dirty: true, lastB: 0, results: [], sndAt: 0, tickT: 0
  };
  hostConnect();
  H.tickT = setInterval(hostTick, 100);
  logEv("host", { code: H.code });
}
function peerReady(fn) { (window.__gmdPeer || Promise.resolve()).then(fn, fn); }
function hostConnect() {
  if (!H) return;
  if (typeof Peer === "undefined" && !H.waited) { H.waited = 1; return peerReady(hostConnect); }
  if (!window.GMDuelNet) { H.status = "ntfy"; return; }
  H.net = GMDuelNet.host(H.code, hostRecv, k => {
    if (!H) return;
    if (k === "taken") { try { H.net.close(); } catch (e) {} H.code = String(100000 + Math.floor(Math.random() * 900000)); D.vkey = ""; hostConnect(); render(); return; }
    H.status = k; const b = qs("#dlNet"); if (b) b.innerHTML = netBadge();
  });
}
function netBadge() {
  if (!H) return "";
  const ok = H.status === "peer" || H.status === "ntfy";
  return ok ? `${ico("check", 16, 3, "#8fbf63")}<span class="he">החדר פתוח</span>` : `${ico("clock", 16, 2.6)}<span class="he">פותחים את החדר…</span>`;
}
function hostRecv(m, cid) {
  if (!H || !m) return;
  if (m.t === "_drop") { const p = H.players.get(cid); if (p) { p.on = false; H.dirty = true; } return; }
  if (m.t === "hello") {
    if (H.banned.has(cid)) { H.net.send(cid, { t: "kick" }); return; }
    let p = H.players.get(cid);
    if (!p) {
      let name = cleanName(m.name) || "Player";
      const used = new Set([...H.players.values()].map(x => x.name.toLowerCase()));
      if (used.has(name.toLowerCase())) { let i = 2; while (used.has((name + " " + i).toLowerCase())) i++; name = name + " " + i; }
      p = { pid: H.nextPid++, cid, name, on: true, joined: Date.now(), w: 0, d: 0, l: 0, dealt: 0, late: H.ph !== "lobby", col: AVATAR_COLS[(H.nextPid - 2) % AVATAR_COLS.length] };
      H.players.set(cid, p);
      if (H.set.mode === "arena" && !H.queue.includes(cid)) H.queue.push(cid);
      SND.join(); logEv("join", { name, late: p.late });
      if (H.ph !== "lobby") toast(name + " · " + "הצטרף/ה");
    }
    p.on = true;
    const L = H.net && H.net.links[cid]; p.via = L ? L.via : "";
    H.net.send(cid, { t: "welcome", pid: p.pid, name: p.name });
    H.net.send(cid, stFor(p));
    H.dirty = true; hostRefresh();
    return;
  }
  const p = H.players.get(cid); if (!p) return;
  p.on = true;
  if (m.t === "ans") hostAnswer(p, m);
  else if (m.t === "bye") hostRemove(cid, "left");
}
function hostAnswer(p, m) {
  const mt = H.matches.find(x => x.id === m.m);
  if (!mt || mt.ph !== "q" || mt.rn !== m.rn) return;
  const i = mt.s.findIndex(x => x.cid === p.cid); if (i < 0) return;
  const S = mt.s[i]; if (S.pick >= 0) return;
  const a = Math.floor(Number(m.a)); if (!(a >= 0 && a < mt.q.choices.length)) return;
  S.pick = a; S.ms = Math.round(now() - mt.t0);
  logEv("ans", { m: mt.id, side: i, a, ok: a === mt.q.correct });
  H.dirty = true;
  if (mt.s.every(x => x.pick >= 0)) hostResolve(mt);
}
function nextQ() {
  if (H.dp >= H.deck.length) { try { if (typeof refreshBank === "function") refreshBank(); } catch (e) {} H.deck = buildDeck(H.set.level); H.dp = 0; }
  return H.deck[H.dp++];
}
function roundMs() { return (H.set.timer || TIMERS[H.set.level] || 15) * 1000; }
function mkSide(p) { return p ? { cid: p.cid, name: p.name, hp: H.set.hits, pick: -1, ms: 0 } : { cid: null, bot: true, name: BOT_NAME, hp: H.set.hits, pick: -1, ms: 0 }; }
function mkMatch(a, b) { const m = { id: H.mid++, s: [mkSide(a), mkSide(b)], r: 0, sd: 0, rn: 0, ph: "q", q: null, t0: 0, dur: 0, res: null, win: null, why: "", revAt: 0 }; startRound(m); return m; }
function startRound(m) {
  m.q = nextQ(); m.ph = "q"; m.t0 = now(); m.dur = roundMs();
  m.s.forEach(x => { x.pick = -1; x.ms = 0; if (x.bot) x.botAt = m.t0 + m.dur * (.3 + Math.random() * .45); });
  H.dirty = true;
}
function hostResolve(m) {
  const c = m.q.correct, ok = m.s.map(x => x.pick === c);
  let k = "miss", h = -1;
  if (ok[0] && ok[1]) k = "clash";
  else if (ok[0] || ok[1]) { k = "hit"; h = ok[0] ? 0 : 1; m.s[1 - h].hp = Math.max(0, m.s[1 - h].hp - 1); const hp = H.players.get(m.s[h].cid); if (hp) hp.dealt++; }
  let f = -1; if (ok[0] && ok[1] && Math.abs(m.s[0].ms - m.s[1].ms) > 150) f = m.s[0].ms < m.s[1].ms ? 0 : 1;
  m.rn++;
  m.res = { n: m.id * 1000 + m.rn, k, h, c, pk: [m.s[0].pick, m.s[1].pick], f, ok };
  m.ph = "rev"; m.revAt = now(); H.dirty = true;
  logEv("res", { m: m.id, k, h, hp: [m.s[0].hp, m.s[1].hp] });
  // sound on the projector for what it shows
  const visible = H.focus === m.id || H.matches.length === 1 || (H.focus == null && H.matches.length <= 4);
  if (visible && now() - H.sndAt > 160) { H.sndAt = now(); SND[k](); }
}
function hostAdvance(m) {
  if (m.s[0].hp <= 0 || m.s[1].hp <= 0) return hostFinish(m, m.s[0].hp > 0 ? 0 : 1, "ko");
  m.r++;
  if (m.r >= H.set.rounds) {
    if (m.s[0].hp !== m.s[1].hp) return hostFinish(m, m.s[0].hp > m.s[1].hp ? 0 : 1, "hp");
    if (m.sd < 3) { m.sd++; return startRound(m); }
    return hostFinish(m, -1, "draw");
  }
  startRound(m);
}
function hostFinish(m, w, why) {
  m.ph = "done"; m.win = w; m.why = why; m.doneAt = now(); H.dirty = true;
  m.s.forEach((x, i) => { const p = x.cid && H.players.get(x.cid); if (!p) return; if (w === -1) p.d++; else if (w === i) p.w++; else p.l++; });
  if (m.s[0].cid && m.s[1].cid) H.played.add([m.s[0].cid, m.s[1].cid].sort().join("|"));
  H.results.push({ b: H.battle, names: [m.s[0].name, m.s[1].name], w, why });
  if (H.set.mode === "arena" && m.s[0].cid && m.s[1].cid) {
    const a = m.s[0].cid, b = m.s[1].cid, rest = H.queue.filter(c => c !== a && c !== b);
    if (w === 0) H.queue = [a].concat(rest, H.players.has(b) ? [b] : []);
    else if (w === 1) H.queue = [b].concat(rest, H.players.has(a) ? [a] : []);
    else H.queue = rest.concat([a, b].filter(c => H.players.has(c)));
  }
  logEv("end", { m: m.id, w, why });
  const visible = H.focus === m.id || H.matches.length === 1;
  if (visible && why !== "forfeit") setTimeout(() => SND.win(), 300);
}
function hostTick() {
  if (!H) return;
  const t = now();
  H.matches.forEach(m => {
    if (m.ph === "q") {
      m.s.forEach(x => { if (x.bot && x.pick < 0 && t >= x.botAt) { const c = m.q.correct, n = m.q.choices.length; x.pick = Math.random() < (BOT_ACC[H.set.level] || .6) ? c : (c + 1 + Math.floor(Math.random() * (n - 1))) % n; x.ms = Math.round(t - m.t0); H.dirty = true; } });
      if (m.s.every(x => x.pick >= 0) || t >= m.t0 + m.dur) hostResolve(m);
    } else if (m.ph === "rev" && t - m.revAt >= REV_MS) hostAdvance(m);
  });
  if (H.ph === "battle" && H.matches.length && H.matches.every(m => m.ph === "done") && t - Math.max(...H.matches.map(m => m.doneAt || 0)) > 2500) {
    H.ph = "between"; H.dirty = true; music("victory"); render();
  }
  if ((H.dirty && t - H.lastB > 120) || t - H.lastB > 1000) { H.dirty = false; H.lastB = t; hostSendAll(); }
}
function hostSendAll() { if (!H || !H.net) return; H.players.forEach(p => { try { H.net.send(p.cid, stFor(p)); } catch (e) {} }); }
function board() {
  return [...H.players.values()].sort((a, b) => (b.w + b.d * .5) - (a.w + a.d * .5) || b.dealt - a.dealt || a.l - b.l || a.pid - b.pid);
}
function matchOf(cid) { for (let i = H.matches.length - 1; i >= 0; i--) { const m = H.matches[i]; const s = m.s.findIndex(x => x.cid === cid); if (s >= 0) return [m, s]; } return null; }
function featured() { return H.matches.find(m => m.id === H.focus) || H.matches.find(m => m.ph !== "done") || H.matches[0] || null; }
function matchView(m, side) {
  const t = now();
  return {
    id: m.id, rn: m.rn, r: m.r, R: H.set.rounds, sd: m.sd, ph: m.ph, left: m.ph === "q" ? Math.max(0, Math.round(m.t0 + m.dur - t)) : 0, dur: m.dur,
    me: side, names: m.s.map(x => x.name), hp: m.s.map(x => x.hp), max: H.set.hits, ans: m.s.map(x => x.pick >= 0), my: side >= 0 ? m.s[side].pick : -1,
    q: { p: m.q.prompt, c: m.q.choices, tp: m.q.topic },
    res: (m.ph === "rev" || m.ph === "done") && m.res ? Object.assign({ ra: Math.round(t - m.revAt) }, m.res) : null,
    win: m.win, why: m.why
  };
}
function stFor(p) {
  const B = board(), rank = B.indexOf(p) + 1;
  const o = { t: "st", ph: H.ph, code: H.code, bn: H.battle, mode: H.set.mode, n: H.players.size, me: { pid: p.pid, name: p.name, w: p.w, d: p.d, l: p.l, col: p.col }, rank, board: B.slice(0, 5).map(x => [x.name, x.w, x.d, x.l, x.pid]) };
  if (H.ph === "battle") {
    const mm = matchOf(p.cid);
    if (mm) o.m = matchView(mm[0], mm[1]);
    else { const f = featured(); if (f) o.watch = matchView(f, -1); }
    if (H.set.mode === "arena") o.line = H.queue.indexOf(p.cid) + 1;
  }
  return o;
}
function swissPairs(ps) {
  const list = shuf(ps.slice()).sort((a, b) => (b.w + b.d * .5) - (a.w + a.d * .5));
  const pairs = [];
  while (list.length > 1) {
    const a = list.shift();
    let j = list.findIndex(b => !H.played.has([a.cid, b.cid].sort().join("|")));
    if (j < 0) j = 0;
    pairs.push([a, list.splice(j, 1)[0]]);
  }
  return { pairs, odd: list[0] || null };
}
function hostStartBattle() {
  const ps = [...H.players.values()].filter(p => p.on);
  if (ps.length < 2) { toast("צריך לפחות 2 שחקנים"); return; }
  if (!H.deck.length || H.deckLevel !== H.set.level) { H.deck = buildDeck(H.set.level); H.dp = 0; H.deckLevel = H.set.level; }
  if (H.deck.length < 4) { toast("אין מספיק שאלות. בחרו עוד נושאים בתפריט"); return; }
  LS.set("gm-duel-set", H.set);
  H.battle++; H.matches = []; H.focus = null;
  ps.forEach(p => { p.late = false; });
  if (H.set.mode === "arena") {
    H.queue = H.queue.filter(c => H.players.has(c) && H.players.get(c).on);
    ps.forEach(p => { if (!H.queue.includes(p.cid)) H.queue.push(p.cid); });
    H.matches = [mkMatch(H.players.get(H.queue[0]), H.players.get(H.queue[1]))];
  } else {
    const { pairs, odd } = swissPairs(ps);
    pairs.forEach(([a, b]) => H.matches.push(mkMatch(a, b)));
    if (odd) H.matches.push(mkMatch(odd, null));
  }
  H.ph = "battle"; H.dirty = true; music("fight"); SND.round();
  logEv("battle", { n: H.battle, matches: H.matches.length });
  render();
}
function hostRemove(cid, why) {
  const p = H.players.get(cid); if (!p) return;
  H.players.delete(cid); H.queue = H.queue.filter(c => c !== cid);
  H.matches.forEach(m => { if (m.ph === "done") return; const i = m.s.findIndex(x => x.cid === cid); if (i >= 0) { m.s[i].hp = 0; m.s[i].cid = null; hostFinish(m, 1 - i, "forfeit"); } });
  setTimeout(() => { try { H && H.net && H.net.forget(cid); } catch (e) {} }, 3000);
  H.dirty = true; logEv(why === "kick" ? "kick" : "left", { name: p.name });
  toast(p.name + " · " + (why === "kick" ? "הוצא/ה מהמשחק" : "יצא/ה מהמשחק"));
  closePop(); hostRefresh();
}
function hostKick(cid) {
  if (!H) return; H.banned.add(cid);
  try { H.net.send(cid, { t: "kick" }); } catch (e) {}
  hostRemove(cid, "kick");
}
function hostClose() {
  if (!H) return;
  const net = H.net;
  try { net && net.broadcast({ t: "closed" }); } catch (e) {}
  setTimeout(() => { try { net && net.broadcast({ t: "closed" }); } catch (e) {} }, 400);
  setTimeout(() => { try { net && net.close(); } catch (e) {} }, 1200);
  clearInterval(H.tickT); H = null; logEv("closed");
}
function hostAgain() {
  H.players.forEach(p => { p.w = p.d = p.l = p.dealt = 0; p.late = false; });
  H.played.clear(); H.results = []; H.matches = []; H.battle = 0; H.ph = "lobby"; H.focus = null; H.dirty = true; music("menu"); render();
}
function hostRefresh() { if (D.upd) D.upd(true); }

/* ================= PLAYER ================= */
function playerJoin(code, name) {
  const key = "gm-duel-cid-" + code;
  let cid = LS.get(key, "");
  if (!cid) { cid = "d" + Math.random().toString(36).slice(2, 10); LS.set(key, cid); }
  LS.set("gm-duel-name", name);
  P = { code, cid, name, net: null, pid: 0, st: null, recvAt: 0, seen: {}, ticked: {}, status: "", helloT: 0, rc: 0, via: "" };
  try { const u = new URL(location.href); u.searchParams.set("duel", code); history.replaceState(null, "", shortPath() + u.search); } catch (e) {}
  playerConnect();
  show("pconn");
}
function playerConnect() {
  if (!P) return;
  if (typeof Peer === "undefined" && !P.waited) { P.waited = 1; return peerReady(playerConnect); }
  if (!window.GMDuelNet) { show("notice", "neterr"); return; }
  P.net = GMDuelNet.join(P.code, P.cid, playerMsg, k => {
    if (!P) return;
    P.status = k;
    if (k === "ready") { sendHello(); clearInterval(P.helloT); P.helloT = setInterval(() => { if (P && !P.pid) sendHello(); }, 2000); }
    else if (k === "noroom") { if (!P.pid) { const c = P.code; playerStop(); show("pjoin", { err: "noroom", code: c }); } }
    else if (k === "lost") reconnectSoon();
  });
}
function sendHello() { if (P && P.net) P.net.send({ t: "hello", name: P.name }); }
function reconnectSoon() { if (!P || P.rc) return; P.rc = setTimeout(() => { if (!P) return; P.rc = 0; try { P.net.close(); } catch (e) {} P.pid = 0; playerConnect(); }, 1500); }
function playerStop() { if (!P) return; clearInterval(P.helloT); clearTimeout(P.rc); try { P.net && P.net.close(); } catch (e) {} P = null; }
function playerMsg(m) {
  if (!P || !m) return;
  if (m.t === "welcome") { P.pid = m.pid; P.name = m.name; clearInterval(P.helloT); return; }
  if (m.t === "kick") { playerStop(); show("notice", "kicked"); return; }
  if (m.t === "closed") { playerStop(); show("notice", "closed"); return; }
  if (m.t !== "st") return;
  if (!P.pid) P.pid = m.me && m.me.pid;
  P.st = m; P.recvAt = now();
  const mv = m.m || m.watch;
  if (m.m && m.m.res && !P.seen[m.m.res.n]) {
    P.seen[m.m.res.n] = 1;
    if (m.m.res.ra < 1400) { SND[m.m.res.k](); if (navigator.vibrate) try { navigator.vibrate(m.m.res.k === "hit" ? (m.m.res.h === m.m.me ? 40 : [60, 40, 90]) : 25); } catch (e) {} }
  }
  if (m.m && m.m.ph === "done" && !P.seen["end" + m.m.id]) { P.seen["end" + m.m.id] = 1; setTimeout(() => (m.m.win === m.m.me ? SND.win : m.m.win === -1 ? SND.round : SND.lose)(), 600); }
  if (m.m && m.m.ph === "q" && !P.seen["q" + m.m.id + "-" + m.m.rn]) { P.seen["q" + m.m.id + "-" + m.m.rn] = 1; if (m.m.rn > 0) SND.round(); }
  void mv;
  render();
}
function playerAnswer(i) {
  const st = P && P.st, m = st && st.m;
  if (!m || m.ph !== "q" || m.my >= 0) return;
  m.my = i; SND.pick();
  P.net.send({ t: "ans", m: m.id, rn: m.rn, a: i });
  logEv("pans", { a: i });
  if (D.upd) D.upd(true);
}
function playerLeave() { try { P && P.net && P.net.send({ t: "bye" }); } catch (e) {} setTimeout(playerStop, 300); }
/* ================= VIEWS ================= */
function root() {
  let r = document.getElementById("duel");
  if (r) return r;
  const st = document.createElement("style"); st.id = "duelCss"; st.textContent = CSS + "body.duel-open #rotateTip{display:none!important}"; document.head.appendChild(st);
  r = document.createElement("div"); r.id = "duel"; r.hidden = true; r.setAttribute("role", "dialog"); r.setAttribute("aria-label", "Grammar Maze Duel");
  r.innerHTML = `<div class="dl-top"><div class="dl-title">Grammar Maze <small>DUEL</small> <span class="he" style="font-family:inherit;font-size:.7em;color:var(--muted,#b9b09b)">· דו-קרב</span></div>
    <div class="dl-tools"><button class="dl-ib" id="dlMusic" data-act="music"></button><button class="dl-ib" id="dlSfx" data-act="sfx"></button><button class="dl-ib" id="dlExit" data-act="exit"></button></div></div>
    <div class="dl-main" id="dlMain"></div>`;
  document.getElementById("app") ? document.body.appendChild(r) : document.body.appendChild(r);
  r.addEventListener("click", onClick);
  r.addEventListener("pointerdown", onPointerDown);
  r.addEventListener("submit", e => { e.preventDefault(); if (e.target.id === "dlJoinF") joinSubmit(); });
  r.addEventListener("input", e => { if (e.target.id === "dlCode") { const v = e.target.value.replace(/\D/g, "").slice(0, 6); if (v !== e.target.value) e.target.value = v; try { sessionStorage.setItem("gm-duel-code-draft", v); } catch (x) {} } if (e.target.id === "dlName") try { sessionStorage.setItem("gm-duel-name-draft", e.target.value); } catch (x) {} });
  return r;
}
function toolsRefresh() {
  const m = qs("#dlMusic"), s = qs("#dlSfx"), x = qs("#dlExit"); if (!m) return;
  m.innerHTML = ico(MUSIC_ON ? "music" : "musicoff", 24); m.classList.toggle("off", !MUSIC_ON); m.setAttribute("aria-pressed", String(MUSIC_ON)); m.setAttribute("aria-label", "מוזיקה"); m.title = "מוזיקה (רק במכשיר הזה)";
  s.innerHTML = ico(SFX_ON ? "vol" : "volx", 24); s.classList.toggle("off", !SFX_ON); s.setAttribute("aria-pressed", String(SFX_ON)); s.setAttribute("aria-label", "צלילים"); s.title = "צלילים (רק במכשיר הזה)";
  const inRoom = !!(H || P);
  x.innerHTML = ico(inRoom ? "logout" : "back", 24) + `<span class="lbl he">${H ? "סגירת החדר" : P ? "יציאה" : "חזרה למבוך"}</span>`;
  x.setAttribute("aria-label", H ? "סגירת החדר" : P ? "יציאה מהמשחק" : "חזרה למבוך");
}
function openDuel() {
  root().hidden = false; D.open = true; document.body.classList.add("duel-open");
  applyMix(); toolsRefresh();
  if (!D.raf) D.raf = requestAnimationFrame(frame);
}
function closeDuel() {
  closePop(); closeLB(); closeConf();
  if (H) hostClose();
  if (P) playerLeave();
  const r = document.getElementById("duel"); if (r) r.hidden = true;
  D.open = false; D.vkey = ""; D.view = ""; D.canvases = []; D.upd = null; D.tick = null;
  document.body.classList.remove("duel-open");
  try { const u = new URL(location.href); if (u.searchParams.has("duel")) { u.searchParams.delete("duel"); history.replaceState(null, "", location.pathname + u.search); } } catch (e) {}
  MUSIC_KIND = ""; MUSIC_PENDING = "";
  try { if (typeof AU !== "undefined" && AU.ctx) { AU.battle = false; setMusic("menu"); } } catch (e) {}
}
function show(view, arg) { D.view = view; D.arg = arg; D.vkey = ""; if (!D.open) openDuel(); render(); }
function curView() {
  if (H) return H.ph === "lobby" ? "lobby" : H.ph === "battle" ? (H.focus != null || H.matches.length === 1 ? "focus" : "grid") : H.ph;
  if (P) { const st = P.st; if (!st) return "pconn"; if (st.ph === "lobby") return "pwait"; if (st.ph === "battle") return st.m ? "pfight" : "pwatch"; return "pboard"; }
  return D.view || "menu";
}
function render() {
  if (!D.open) return;
  const v = curView();
  let key = v;
  if (H) key += "|" + H.code + "|" + H.battle + "|" + (H.focus == null ? "" : H.focus) + "|" + H.matches.length + "|" + (H.dock ? 1 : 0);
  else if (P && P.st) key += "|" + (P.st.m ? P.st.m.id : "") + "|" + P.st.ph;
  else key += "|" + JSON.stringify(D.arg || "");
  if (key !== D.vkey) { D.vkey = key; build(v); toolsRefresh(); }
  else if (D.upd) D.upd(false);
}
function build(v) {
  closePop();
  const main = qs("#dlMain"); D.canvases = []; D.upd = null; D.tick = null;
  const B = VIEWS[v] || VIEWS.menu;
  main.innerHTML = B.html();
  main.scrollTop = 0;
  if (B.wire) B.wire(main);
  if (D.upd) D.upd(true);
  logEv("view", { v });
}
function credit() { const demo = /\/demo\//.test(location.pathname); return `<p class="dl-credit">\u00A9 2026 Amir \u00B7 Englishia \u00B7 All rights reserved \u00B7 ${demo ? "Demo version " + DV : "Version " + DV}</p>`; }
function heartsHTML(n, max, sz) { let h = ""; for (let i = 0; i < max; i++) h += ico("heart", sz || 18, 2, i < n ? "#e0413a" : "rgba(234,217,174,.5)").replace('fill="none"', i < n ? 'fill="#e0413a"' : 'fill="none"'); return `<span class="dl-hearts">${h}</span>`; }
function sayFor(mv, who) {
  // who: "me" (phone in the duel) | "host" | "watch"
  if (!mv) return ["", ""];
  const N = mv.names;
  if (mv.ph === "done") {
    if (who === "me") return mv.win === -1 ? [`<span class="he">תיקו!</span>`, "gold"] : mv.win === mv.me ? [`<span class="he">ניצחת!</span> ${mv.why === "forfeit" ? `<span class="he">(היריב יצא)</span>` : ""}`, "good"] : [`<span class="he">הפסדת. בפעם הבאה!</span>`, "bad"];
    return mv.win === -1 ? [`<span class="he">תיקו!</span>`, "gold"] : [`<span class="he">ניצחון של</span> <b class="en">${esc(N[mv.win])}</b> <span class="muted he">(${WHY[mv.why] || ""})</span>`, "gold"];
  }
  if (mv.ph === "rev" && mv.res) {
    const r = mv.res;
    if (r.k === "clash") return [`<span class="he">${who === "me" ? "שניכם צדקתם! החרבות התנגשו" : "שניהם צדקו! החרבות התנגשו"}</span>${who === "host" && r.f >= 0 ? ` <span class="muted"><span class="he">· תשובה ראשונה:</span> <span class="en">${esc(N[r.f])}</span></span>` : ""}`, "gold"];
    if (r.k === "miss") return [`<span class="he">${who === "me" ? "שניכם טעיתם. המכות פספסו" : "שניהם טעו. המכות פספסו"}</span>`, "bad"];
    if (who === "me") return r.h === mv.me ? [`<span class="he">צדקת! פגעת ביריב</span>`, "good"] : [`<span class="he">טעות. היריב פגע בך</span>`, "bad"];
    return [`<span class="he">פגיעה של</span> <b class="en">${esc(N[r.h])}</b>`, "good"];
  }
  if (mv.ph === "q") {
    if (who === "me") return mv.my >= 0 ? [`<span class="he">חכו לתשובה של היריב…</span>`, ""] : [`<span class="he">בחרו את התשובה הנכונה</span>`, ""];
    return [`<span class="he">מחכים לתשובות…</span>`, ""];
  }
  return ["", ""];
}
function roundLabel(mv) {
  if (!mv) return "";
  if (mv.r >= mv.R) return `<span class="he">סיבוב מכריע</span>`;
  return `<span class="he">סיבוב</span> <span class="en">${Math.min(mv.r + 1, mv.R)}/${mv.R}</span>`;
}
/* local remaining time for a match view received at recvAt */
function leftOf(mv, recvAt) { return Math.max(0, mv.left - (now() - recvAt)); }
function timerUpd(el, bar, left, dur) {
  const sec = Math.ceil(left / 1000);
  if (el) { const s = left > 0 ? ico("clock", 18, 2.6) + " <span class='en'>" + sec + "</span>" : ""; if (el._s !== s) { el._s = s; el.innerHTML = s; } }
  if (bar) { const k = dur ? clamp(left / dur, 0, 1) : 0; bar.firstElementChild.style.transform = "scaleX(" + k.toFixed(3) + ")"; bar.classList.toggle("low", left < 3500); }
}
function optsHTML(mv, phone) {
  const q = mv.q, rev = (mv.ph === "rev" || mv.ph === "done") && mv.res;
  return q.c.map((c, i) => {
    let cls = "dl-opt";
    if (rev) { if (i === mv.res.c) cls += " ok"; else if (phone ? mv.my === i : mv.res.pk.includes(i)) cls += " bad"; }
    else if (phone && mv.my === i) cls += " pick";
    let who = "";
    if (!phone && rev) { const ws = mv.names.filter((n, k) => mv.res.pk[k] === i); if (ws.length) who = `<span class="who">${ws.map(n => `<span>${esc(n)}</span>`).join("")}</span>`; }
    const dis = phone && (mv.ph !== "q" || mv.my >= 0) ? " disabled" : "";
    return `<button type="button" class="${cls}"${phone ? ` data-act="ans" data-i="${i}"` : ""}${dis}><span>${esc(c)}</span>${who}</button>`;
  }).join("");
}
function qrInto(cv, code) { try { mpDrawQr(cv, joinURL(code)); } catch (e) {} }
function dockHTML() {
  if (!H) return "";
  if (!H.dock) return `<button class="dl-ib dl-dock-show" data-act="dock" aria-label="הצגת קוד ההצטרפות" title="הצגת קוד ההצטרפות">${ico("hash", 24)}</button>`;
  return `<div class="dl-dock" id="dlDock"><button class="dl-qr" data-act="qr" aria-label="הגדלת קוד ה-QR"><canvas id="dlDockQr"></canvas></button>
    <div><div class="dc">${digits(H.code)}</div><div class="du">${ico("link", 14, 2.6)}<span>${esc(joinShown(H.code))}</span></div></div>
    <button class="dl-ib" data-act="dock" aria-label="הסתרת קוד ההצטרפות" title="הסתרת קוד ההצטרפות">${ico("eyeoff", 20)}</button></div>`;
}
function wireDock(main) { const c = qs("#dlDockQr", main); if (c) qrInto(c, H.code); }
function tileHTML(p) {
  const mm = H.ph === "battle" ? matchOf(p.cid) : null;
  return `<button type="button" class="dl-pt${p.on ? "" : " offl"}" data-act="ptile" data-pid="${p.pid}" aria-label="${esc(p.name)}"><canvas data-col="${p.col}"></canvas><span class="nm en">${esc(p.name)}</span><span class="rec"><span class="en">${p.w}-${p.d}-${p.l}</span>${mm && mm[0].ph !== "done" ? " · " + ico("swords", 13, 2.4) : ""}${p.on ? "" : " · " + ico("wifioff", 13, 2.4)}</span></button>`;
}
function fillTiles(box) {
  const ps = [...H.players.values()];
  const sig = ps.map(p => [p.pid, p.name, p.on, p.w, p.d, p.l, H.ph === "battle" && matchOf(p.cid) ? matchOf(p.cid)[0].ph : ""].join(":")).join("|");
  if (box._sig === sig) return; box._sig = sig;
  box.innerHTML = ps.length ? ps.map(tileHTML).join("") : `<p class="muted he">מחכים לשחקנים…</p>`;
  qsa("canvas[data-col]", box).forEach(c => drawAvatar(c, c.dataset.col));
}
function chipsHTML(k) {
  const S = H.set;
  let items;
  if (k === "mode") items = Object.keys(MODES).map(v => [v, `<span class="he">${MODES[v][0]}</span>`]);
  else if (k === "level") items = levelKeys().map(v => [v, `<span class="en">${esc(lvl(v).label)}</span> · <span class="he">${esc(lvl(v).he)}</span>`]);
  else if (k === "hits") items = [3, 4, 5].map(v => [v, `<span class="en">${v}</span>`]);
  else if (k === "rounds") items = [5, 7, 10].map(v => [v, `<span class="en">${v}</span>`]);
  else items = [0, 10, 15, 20, 30].map(v => [v, v ? `<span class="en">${v}</span> <span class="he">שניות</span>` : `<span class="he">לפי הרמה</span> (<span class="en">${TIMERS[S.level] || 15}</span>)`]);
  return items.map(([v, l]) => `<button type="button" class="dl-chip${S[k] === v ? " on" : ""}" data-act="set" data-k="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${l}</button>`).join("");
}
const VIEWS = {};
/* ---- menu ---- */
VIEWS.menu = {
  html: () => `<div class="dl-wrap"><div class="dl-card">
    <h2>Duel <span class="he" style="font-family:inherit;font-size:.6em;color:var(--muted,#b9b09b)">· דו-קרב</span></h2>
    <p class="he">כל שחקן עונה בטלפון שלו, על אותה שאלה. שניכם צודקים: החרבות מתנגשות. רק אחד צודק: הוא פוגע בשני. שניכם טועים: המכות מפספסות.</p>
    <canvas class="big" id="dlDemo" style="display:block;width:100%;height:min(34vh,330px);border-radius:16px;margin:10px 0;border:1.5px solid var(--line,rgba(234,217,174,.28))"></canvas>
    <div class="dl-menu">
      <button type="button" class="dl-btn" data-act="host">${ico("swords", 34, 2.4)}<span class="he">פתיחת חדר (מורה / לוח)</span><small class="en">Open a room for the class</small></button>
      <button type="button" class="dl-btn sec" data-act="tojoin">${ico("users", 34, 2.4)}<span class="he">הצטרפות עם קוד</span><small class="en">Join with a code</small></button>
    </div>${credit()}</div></div>`,
  wire(main) {
    const kinds = ["clash", "hit", "miss"]; let n = 0, last = 0, hp = [3, 3], cur = null;
    D.canvases.push({ cv: qs("#dlDemo", main), V: () => {
      const t = now();
      if (t - last > 2600) { last = t; n++; const k = kinds[n % 3]; const h = n % 2; if (k === "hit") { hp[1 - h]--; if (hp[1 - h] <= 0) hp = [3, 3]; } cur = { n, k, h }; }
      return { names: ["Noa", "Adam"], hp, max: 3, me: -1, res: cur, ph: "rev" };
    } });
  }
};
/* ---- join (phone). Built once; nothing re-renders it on resize, so the typed code survives the keyboard closing. ---- */
VIEWS.pjoin = {
  html() {
    const a = D.arg || {};
    let code = a.code || "", name = "";
    try { code = code || sessionStorage.getItem("gm-duel-code-draft") || ""; name = sessionStorage.getItem("gm-duel-name-draft") || ""; } catch (e) {}
    if (!name) { try { const u = window.EnglishiaAuth && EnglishiaAuth.user; if (u) name = u.displayName || u.username || ""; } catch (e) {} name = name || LS.get("gm-duel-name", ""); }
    const err = a.err === "noroom" ? "לא מצאנו חדר עם הקוד הזה. בדקו את הקוד ונסו שוב." : "";
    return `<div class="dl-phone"><div class="dl-card"><h2 class="he">הצטרפות לדו-קרב</h2>
      <form id="dlJoinF" autocomplete="off" novalidate>
        <div class="dl-field"><label for="dlCode" class="he">קוד החדר (6 ספרות)</label><input id="dlCode" class="code" inputmode="numeric" pattern="[0-9]*" maxlength="6" enterkeyhint="next" value="${esc(String(code).replace(/\D/g, "").slice(0, 6))}"></div>
        <div class="dl-field"><label for="dlName" class="he">השם שלך</label><input id="dlName" maxlength="16" enterkeyhint="go" autocapitalize="words" value="${esc(cleanName(name))}"></div>
        <div class="dl-err he" id="dlErr" role="alert">${err}</div>
        <button class="dl-btn wide" type="submit" id="dlJoinBtn">${ico("play", 24, 2.6)}<span class="he">הצטרפות</span></button>
      </form></div>${credit()}</div>`;
  },
  wire(main) {
    const c = qs("#dlCode", main), n = qs("#dlName", main);
    c.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); n.focus(); } });
    setTimeout(() => { try { (c.value.length === 6 ? n : c).focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
};
function joinSubmit() {
  if (P) return;
  const c = qs("#dlCode"), n = qs("#dlName"), err = qs("#dlErr"); if (!c || !n) return;
  const code = c.value.replace(/\D/g, ""), name = cleanName(n.value);
  if (code.length !== 6) { err.textContent = "הקוד צריך להיות 6 ספרות."; c.focus(); return; }
  if (!name) { err.textContent = "כתבו את השם שלכם."; n.focus(); return; }
  try { sessionStorage.setItem("gm-duel-name-draft", name); } catch (e) {}
  playerJoin(code, name);
}
VIEWS.pconn = {
  html: () => `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-big he">מתחברים לחדר…</div><div class="dl-code">${P ? digits(P.code) : ""}</div><p class="muted he">זה לוקח כמה שניות.</p>
    <button type="button" class="dl-btn sec" data-act="leave">${ico("x", 22)}<span class="he">ביטול</span></button></div></div>`
};
VIEWS.notice = {
  html() {
    const k = D.arg;
    const T = { kicked: ["userx", "המורה הוציא/ה אותך מהמשחק"], closed: ["logout", "המורה סגר/ה את החדר"], neterr: ["wifioff", "אין חיבור. בדקו את האינטרנט ונסו שוב."] }[k] || ["info", ""];
    return `<div class="dl-notice"><div class="dl-card">${ico(T[0], 64, 2.2, "#f2a33a")}<div class="dl-big he" role="alert">${T[1]}</div>
      <button type="button" class="dl-btn" data-act="menu">${ico("back", 22, 2.6)}<span class="he">חזרה לתפריט הדו-קרב</span></button></div></div>`;
  }
};
/* ---- host lobby ---- */
VIEWS.lobby = {
  html: () => `<div class="dl-wrap"><div class="dl-lobby">
    <div class="dl-card dl-join"><h3 class="he">הצטרפות לחדר</h3>
      <button type="button" class="dl-qr" data-act="qr" aria-label="הגדלת קוד ה-QR" title="הגדלת קוד ה-QR"><canvas id="dlQr"></canvas><span class="zz">${ico("zoom", 18, 2.6, "#fff")}</span></button>
      <div class="dl-code">${digits(H.code)}</div>
      <div class="dl-url">${ico("link", 18, 2.6)}<span>${esc(joinShown(H.code))}</span></div>
      <p class="he muted">סרקו את הקוד או פתחו את הקישור, וכתבו שם.</p>
      <div class="dl-net" id="dlNet">${netBadge()}</div></div>
    <div class="dl-card"><h3 class="he">הגדרות</h3>
      <div class="dl-lbl he">איך משחקים</div><div class="dl-chips" id="dlc-mode">${chipsHTML("mode")}</div>
      <div class="dl-lbl he">רמת קושי</div><div class="dl-chips" id="dlc-level">${chipsHTML("level")}</div>
      <div class="dl-lbl he">לבבות לכל שחקן</div><div class="dl-chips" id="dlc-hits">${chipsHTML("hits")}</div>
      <div class="dl-lbl he">סיבובים בכל קרב</div><div class="dl-chips" id="dlc-rounds">${chipsHTML("rounds")}</div>
      <div class="dl-lbl he">זמן לכל שאלה</div><div class="dl-chips" id="dlc-timer">${chipsHTML("timer")}</div>
      <p class="muted" id="dlTopics"></p>
      <h3><span class="he">שחקנים</span> · <span id="dlCount" class="en">0</span></h3>
      <div class="dl-players" id="dlPlayers"></div>
      <div class="dl-row" style="margin-top:16px"><button type="button" class="dl-btn" data-act="start" id="dlStart">${ico("swords", 26, 2.4)}<span class="he">התחלת הקרב</span></button><span class="muted he" id="dlStartHint"></span></div>
    </div></div>${credit()}</div>`,
  wire(main) {
    qrInto(qs("#dlQr", main), H.code);
    const t = qs("#dlTopics", main); const n = deckSize(H.set.level);
    t.innerHTML = `<span class="he">הנושאים וסוגי השאלות לפי הבחירה בתפריט המבוך</span> · <span class="en">${n}</span> <span class="he">שאלות</span>`;
    D.upd = () => {
      fillTiles(qs("#dlPlayers", main));
      const on = [...H.players.values()].filter(p => p.on).length;
      qs("#dlCount", main).textContent = String(H.players.size);
      const b = qs("#dlStart", main); b.disabled = on < 2;
      qs("#dlStartHint", main).textContent = on < 2 ? "צריך לפחות 2 שחקנים" : (H.set.mode === "all" && on % 2 ? "מספר אי-זוגי: שחקן אחד יילחם בגובלין" : "");
    };
  }
};
/* ---- host battle: all pairs ---- */
function battleHead(extra) {
  return `<div class="dl-bhead">${extra || ""}<span class="bt"><span class="he">סבב</span> <span class="en">${H.battle}</span></span><span class="muted he">${MODES[H.set.mode][0]}</span><span style="flex:1"></span>
    <button type="button" class="dl-btn sec" data-act="roster">${ico("users", 22)}<span class="he">שחקנים</span> <span class="en" id="dlCount">${H.players.size}</span></button>
    <button type="button" class="dl-btn sec" data-act="endbattle">${ico("skip", 22)}<span class="he">סיום הסבב</span></button></div>`;
}
VIEWS.grid = {
  html: () => `<div class="dl-wrap dl-battle">${battleHead()}<div class="dl-grid" style="--cols:${H.matches.length <= 1 ? 1 : H.matches.length <= 4 ? 2 : H.matches.length <= 9 ? 3 : 4}">${H.matches.map(m => `<button type="button" class="dl-mc" data-act="focus" data-mid="${m.id}" aria-label="הגדלת הקרב"><canvas id="mc-${m.id}"></canvas><div class="mq" id="mq-${m.id}"></div><div class="ms"><span id="mr-${m.id}"></span><span id="mt-${m.id}"></span></div></button>`).join("")}</div></div>${dockHTML()}`,
  wire(main) {
    wireDock(main);
    H.matches.forEach(m => D.canvases.push({ cv: qs("#mc-" + m.id, main), V: () => matchView(m, -1) }));
    D.tick = () => {
      H.matches.forEach(m => {
        const mv = matchView(m, -1), q = qs("#mq-" + m.id, main), r = qs("#mr-" + m.id, main), tt = qs("#mt-" + m.id, main);
        const qh = m.ph === "done" ? sayFor(mv, "host")[0] : promptHTML(mv.q.p);
        if (q && q._h !== qh) { q._h = qh; q.innerHTML = qh; q.style.direction = m.ph === "done" ? "rtl" : "ltr"; }
        const rl = m.ph === "done" ? "" : roundLabel(mv); if (r && r._h !== rl) { r._h = rl; r.innerHTML = rl; }
        if (tt) { const s = m.ph === "q" ? Math.ceil(mv.left / 1000) + "s" : ""; if (tt._s !== s) { tt._s = s; tt.textContent = s; } }
      });
    };
    D.upd = () => { const c = qs("#dlCount", main); if (c) c.textContent = String(H.players.size); };
  }
};
/* ---- host battle: one duel big ---- */
VIEWS.focus = {
  html() {
    const m = featured(); if (!m) return "";
    const back = H.matches.length > 1 ? `<button type="button" class="dl-btn sec" data-act="grid">${ico("grid", 22)}<span class="he">כל הזוגות</span></button>` : "";
    return `<div class="dl-wrap dl-battle">${battleHead(back)}
      <div class="dl-focus"><canvas class="big" id="dlBig"></canvas>
        <div class="dl-qbox"><div class="dl-qtop"><span id="dlRound"></span><span class="en" id="dlTopic"></span><span id="dlClock"></span></div>
          <div class="dl-tbar" id="dlTbar"><i></i></div>
          <div class="dl-q" id="dlQ"></div><div class="dl-opts" id="dlOpts"></div>
          <div class="dl-say" id="dlSay" aria-live="polite"></div></div>
        ${H.set.mode === "arena" ? `<p class="he muted" id="dlLine"></p>` : ""}
      </div></div>${dockHTML()}`;
  },
  wire(main) {
    wireDock(main);
    const m = featured(); if (!m) return;
    D.canvases.push({ cv: qs("#dlBig", main), V: () => matchView(m, -1) });
    let lastQ = "", lastO = "", lastS = "";
    D.tick = () => {
      const mv = matchView(m, -1);
      timerUpd(qs("#dlClock", main), qs("#dlTbar", main), mv.left, mv.dur);
      const rl = m.ph === "done" ? "" : roundLabel(mv), re = qs("#dlRound", main); if (re._h !== rl) { re._h = rl; re.innerHTML = rl; }
      const tp = qs("#dlTopic", main); if (tp.textContent !== mv.q.tp) tp.textContent = mv.q.tp;
      const qk = mv.rn + ":" + mv.q.p; if (qk !== lastQ) { lastQ = qk; qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); }
      const ok = mv.ph + ":" + mv.rn + ":" + mv.ans.join(); if (ok !== lastO) { lastO = ok; qs("#dlOpts", main).innerHTML = optsHTML(mv, false); }
      const [s, cls] = sayFor(mv, "host"); const sk = s + cls; if (sk !== lastS) { lastS = sk; const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
      const ln = qs("#dlLine", main);
      if (ln) { const nx = H.queue.slice(2, 5).map(c => H.players.get(c)).filter(Boolean).map(p => esc(p.name)).join(" · "); const h = nx ? `<span class="he">הבאים בתור:</span> <span class="en">${nx}</span>` : ""; if (ln._h !== h) { ln._h = h; ln.innerHTML = h; } }
    };
    D.upd = () => { const c = qs("#dlCount", main); if (c) c.textContent = String(H.players.size); };
  }
};
function boardHTML(rows, meName) {
  return `<div class="dl-board">${rows.map((p, i) => `<div class="dl-br${p.name === meName ? " me" : ""}"><span class="r">${i < 3 ? ico(i === 0 ? "crown" : "trophy", 22, 2.4, ["#ffd04a", "#d6dbe3", "#d08a4a"][i]) : i + 1}</span><span class="n en">${esc(p.name)}</span><span class="w"><span class="he">ניצחונות:</span> <b class="en">${p.w}</b></span></div>`).join("")}</div>`;
}
VIEWS.between = {
  html: () => `<div class="dl-wrap dl-wide"><div class="dl-card"><h2><span class="he">סוף סבב</span> <span class="en">${H.battle}</span></h2>
    <div class="dl-results">${H.results.filter(r => r.b === H.battle).map(r => `<div class="dl-res">${r.w === -1 ? `<span class="en">${esc(r.names[0])}</span> · <span class="en">${esc(r.names[1])}</span> · <span class="he">תיקו</span>` : `${ico("crown", 20, 2.4, "#ffd04a")} <b class="en">${esc(r.names[r.w])}</b> <span class="he">ניצח/ה את</span> <span class="en">${esc(r.names[1 - r.w])}</span> <span class="muted he">(${WHY[r.why] || ""})</span>`}</div>`).join("")}</div>
    <h3 class="he">טבלת ניצחונות</h3>${boardHTML(board())}
    <div class="dl-row" style="margin-top:16px"><button type="button" class="dl-btn" data-act="next">${ico("swords", 24, 2.4)}<span class="he">הסבב הבא</span></button>
      <button type="button" class="dl-btn sec" data-act="final">${ico("trophy", 24, 2.4)}<span class="he">תוצאות סופיות</span></button></div></div></div>${dockHTML()}`,
  wire: main => wireDock(main)
};
VIEWS.final = {
  html() {
    const B = board(), top = B.slice(0, 3), order = [1, 0, 2].filter(i => top[i]);
    return `<div class="dl-wrap dl-wide"><div class="dl-card dl-center"><h2 class="he">אלופי הדו-קרב</h2>
      <div class="dl-podium">${order.map(i => `<div class="pd"><canvas data-col="${top[i].col}" style="width:64px;height:64px"></canvas><div class="pn en">${esc(top[i].name)}</div><div class="blk" style="height:${[120, 86, 64][i]}px">${i + 1}</div></div>`).join("")}</div>
      ${boardHTML(B)}
      <div class="dl-row" style="margin-top:16px;justify-content:center"><button type="button" class="dl-btn" data-act="again">${ico("play", 22, 2.6)}<span class="he">משחק חדש באותו חדר</span></button>
        <button type="button" class="dl-btn sec" data-act="exit">${ico("logout", 22)}<span class="he">סגירת החדר</span></button></div></div></div>`;
  },
  wire(main) { qsa("canvas[data-col]", main).forEach(c => drawAvatar(c, c.dataset.col)); }
};
/* ---- phone views ---- */
VIEWS.pwait = {
  html: () => `<div class="dl-phone dl-center"><div class="dl-card"><canvas id="dlAva" style="width:96px;height:96px"></canvas>
    <div class="dl-big en" id="dlMe"></div><p class="he">נכנסת! מחכים שהמורה יתחיל את הקרב.</p>
    <p class="muted"><span class="he">שחקנים בחדר:</span> <b class="en" id="dlN"></b></p></div>${credit()}</div>`,
  wire(main) {
    D.upd = () => { const st = P.st; qs("#dlMe", main).textContent = st.me.name; qs("#dlN", main).textContent = String(st.n); const a = qs("#dlAva", main); if (a._c !== st.me.col) { a._c = st.me.col; drawAvatar(a, st.me.col || AVATAR_COLS[0]); } };
  }
};
VIEWS.pfight = {
  html: () => `<div class="dl-phone">
    <div class="dl-qtop"><span id="dlRound"></span><span id="dlClock"></span></div>
    <div class="dl-tbar" id="dlTbar"><i></i></div>
    <canvas class="mini" id="dlMini"></canvas>
    <div class="dl-hpbar"><span class="side"><span class="nm en" id="dlN0"></span><span id="dlH0"></span></span><span class="side"><span id="dlH1"></span><span class="nm en" id="dlN1"></span></span></div>
    <div class="dl-say" id="dlSay" aria-live="polite"></div>
    <div class="dl-qbox"><div class="dl-q" id="dlQ"></div><div class="dl-opts" id="dlOpts"></div></div></div>`,
  wire(main) {
    D.canvases.push({ cv: qs("#dlMini", main), V: () => { const mv = P && P.st && P.st.m; if (!mv) return null; const v = Object.assign({}, mv); if (v.res) v.res = Object.assign({}, v.res, { ra: v.res.ra + (now() - P.recvAt) }); return v; } });
    let lastQ = "", lastO = "", lastS = "";
    D.tick = () => {
      const mv = P && P.st && P.st.m; if (!mv) return;
      const left = mv.ph === "q" ? leftOf(mv, P.recvAt) : 0;
      timerUpd(qs("#dlClock", main), qs("#dlTbar", main), left, mv.dur);
      if (mv.ph === "q" && mv.my < 0) { const s = Math.ceil(left / 1000), k = mv.id + ":" + mv.rn + ":" + s; if (s > 0 && s <= 3 && !P.ticked[k]) { P.ticked[k] = 1; SND.tick(); } }
    };
    D.upd = () => {
      const mv = P.st.m; if (!mv) return;
      const me = mv.me, op = 1 - me;
      const rl = mv.ph === "done" ? "" : roundLabel(mv), re = qs("#dlRound", main); if (re._h !== rl) { re._h = rl; re.innerHTML = rl; }
      [0, 1].forEach(i => { const n = qs("#dlN" + i, main); n.textContent = (i === me ? "\u25B8 " : "") + mv.names[i]; n.classList.toggle("me", i === me); const hh = heartsHTML(mv.hp[i], mv.max, i === me ? 20 : 16); const he = qs("#dlH" + i, main); if (he._h !== hh) { he._h = hh; he.innerHTML = hh; } });
      void op;
      const qk = mv.rn + ":" + mv.q.p; if (qk !== lastQ) { lastQ = qk; qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); }
      const ok = mv.ph + ":" + mv.rn + ":" + mv.my + ":" + (mv.res ? mv.res.n : ""); if (ok !== lastO) { lastO = ok; qs("#dlOpts", main).innerHTML = optsHTML(mv, true); }
      const [s, cls] = sayFor(mv, "me"); const sk = s + cls; if (sk !== lastS) { lastS = sk; const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
    };
  }
};
VIEWS.pwatch = {
  html: () => `<div class="dl-phone"><div class="dl-say gold"><span class="he">צופים בקרב</span></div>
    <canvas class="mini" id="dlMini"></canvas><div class="dl-say" id="dlSay"></div>
    <div class="dl-qbox"><div class="dl-q" id="dlQ" style="font-size:20px"></div></div><p class="dl-center he" id="dlLine"></p></div>`,
  wire(main) {
    D.canvases.push({ cv: qs("#dlMini", main), V: () => { const mv = P && P.st && P.st.watch; if (!mv) return null; const v = Object.assign({}, mv); if (v.res) v.res = Object.assign({}, v.res, { ra: v.res.ra + (now() - P.recvAt) }); return v; } });
    D.upd = () => {
      const st = P.st, mv = st.watch;
      if (mv) { qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); const [s, cls] = sayFor(mv, "watch"); const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
      qs("#dlLine", main).innerHTML = st.mode === "arena" && st.line ? `<span class="he">המקום שלך בתור:</span> <b class="en">${st.line}</b>` : `<span class="he">הקרב שלך יתחיל בסבב הבא.</span>`;
    };
  }
};
VIEWS.pboard = {
  html: () => `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-big he" id="dlT"></div>
    <p><span class="he">המקום שלך:</span> <b class="en" id="dlRank" style="font-size:28px"></b></p>
    <p class="muted"><span class="he">ניצחונות</span> <b class="en" id="dlW"></b> · <span class="he">תיקו</span> <b class="en" id="dlD"></b> · <span class="he">הפסדים</span> <b class="en" id="dlL"></b></p>
    <div id="dlBoard" style="text-align:start"></div></div></div>`,
  wire(main) {
    D.upd = () => {
      const st = P.st;
      qs("#dlT", main).textContent = st.ph === "final" ? "המשחק נגמר!" : "הסבב נגמר";
      qs("#dlRank", main).textContent = st.rank + " / " + st.n; qs("#dlW", main).textContent = st.me.w; qs("#dlD", main).textContent = st.me.d; qs("#dlL", main).textContent = st.me.l;
      const h = boardHTML(st.board.map(r => ({ name: r[0], w: r[1], d: r[2], l: r[3] })), st.me.name); const b = qs("#dlBoard", main); if (b._h !== h) { b._h = h; b.innerHTML = h; }
    };
  }
};
/* ================= interaction ================= */
function onPointerDown(e) {
  // Join button: act on pointerdown and keep the input focused, so the keyboard closing (and the page resizing) can't swallow the tap.
  const b = e.target.closest && e.target.closest("#dlJoinBtn");
  if (b) { e.preventDefault(); joinSubmit(); }
}
function onClick(e) {
  const a = e.target.closest("[data-act]"); if (!a) { if (e.target.closest(".dl-lb")) closeLB(); return; }
  const act = a.dataset.act;
  switch (act) {
    case "music": MUSIC_ON = !MUSIC_ON; LS.set("gm-duel-music", MUSIC_ON); applyMix(); toolsRefresh(); if (MUSIC_ON && !MUSIC_KIND) render(); logEv("mute", { music: MUSIC_ON }); break;
    case "sfx": SFX_ON = !SFX_ON; LS.set("gm-duel-sfx", SFX_ON); applyMix(); toolsRefresh(); if (SFX_ON) SND.pick(); break;
    case "exit":
      if (H) confirmBox("לסגור את החדר לכולם?", "סגירת החדר", () => { hostClose(); show("menu"); music("menu"); });
      else if (P) confirmBox("לצאת מהמשחק?", "יציאה", () => { playerLeave(); setTimeout(() => show("menu"), 320); });
      else closeDuel();
      break;
    case "host": hostCreate(); D.view = ""; music("menu"); render(); break;
    case "tojoin": show("pjoin", {}); break;
    case "menu": show("menu"); break;
    case "leave": playerLeave(); setTimeout(() => show("menu"), 320); break;
    case "set": {
      const k = a.dataset.k; let v = a.dataset.v; if (k !== "mode" && k !== "level") v = +v;
      H.set[k] = v; LS.set("gm-duel-set", H.set);
      const box = qs("#dlc-" + k); if (box) box.innerHTML = chipsHTML(k);
      if (k === "level") { const tb = qs("#dlc-timer"); if (tb) tb.innerHTML = chipsHTML("timer"); H.deck = []; const t = qs("#dlTopics"); if (t) t.innerHTML = `<span class="he">הנושאים וסוגי השאלות לפי הבחירה בתפריט המבוך</span> · <span class="en">${deckSize(v)}</span> <span class="he">שאלות</span>`; }
      if (D.upd) D.upd(true);
      break;
    }
    case "start": case "next": hostStartBattle(); break;
    case "final": H.ph = "final"; H.dirty = true; music("victory"); render(); break;
    case "again": hostAgain(); break;
    case "focus": H.focus = +a.dataset.mid; render(); break;
    case "grid": H.focus = null; render(); break;
    case "dock": H.dock = !H.dock; LS.set("gm-duel-dock", H.dock); D.vkey = ""; render(); break;
    case "qr": openLB(); break;
    case "roster": openRoster(); break;
    case "ptile": openPop(+a.dataset.pid, a); break;
    case "kick": openPop(D.pop && D.pop.pid, D.pop && D.pop.anchor, true); break;
    case "kickyes": { const p = [...H.players.values()].find(x => x.pid === (D.pop && D.pop.pid)); if (p) hostKick(p.cid); closePop(); refreshRoster(true); break; }
    case "popx": closePop(); break;
    case "confok": { const f = D.confFn; closeConf(); if (f) f(); break; }
    case "confno": closeConf(); break;
    case "rosterx": closeConf(); break;
    case "endbattle": confirmBox("לסיים את הסבב עכשיו? המנצח ייקבע לפי הלבבות.", "סיום הסבב", hostEndBattle); break;
    case "ans": playerAnswer(+a.dataset.i); break;
  }
}
function hostEndBattle() {
  if (!H) return;
  H.matches.forEach(m => { if (m.ph === "done") return; const a = m.s[0].hp, b = m.s[1].hp; hostFinish(m, a === b ? -1 : a > b ? 0 : 1, a === b ? "draw" : "hp"); });
  H.ph = "between"; H.dirty = true; music("victory"); render();
}
/* popover: who is this player + remove */
function openPop(pid, anchor, confirmStep) {
  if (!H) return;
  const p = [...H.players.values()].find(x => x.pid === pid); if (!p) return;
  closePop();
  const mm = H.ph === "battle" ? matchOf(p.cid) : null;
  let now2 = `<span class="he">מחכה</span>`;
  if (mm && mm[0].ph !== "done") { const o = mm[0].s[1 - mm[1]]; now2 = `<span class="he">בקרב נגד</span> <span class="en">${esc(o.name)}</span>`; }
  const via = { p: "WebRTC", s: "relay", n: "relay (https)" }[p.via] || "-";
  const el = document.createElement("div"); el.className = "dl-pop"; el.setAttribute("role", "dialog");
  el.innerHTML = `<div class="pn en">${esc(p.name)}</div><dl>
      <dt class="he">מצב</dt><dd class="he">${p.on ? "מחובר/ת" : "לא מחובר/ת"}</dd>
      <dt class="he">הצטרף/ה ב-</dt><dd class="en">${hhmm(p.joined)}</dd>
      <dt class="he">ניצחונות</dt><dd class="en">${p.w} <span class="muted">(${p.d}-${p.l})</span></dd>
      <dt class="he">פגיעות</dt><dd class="en">${p.dealt}</dd>
      <dt class="he">עכשיו</dt><dd>${now2}</dd>
      <dt class="he">חיבור</dt><dd class="en">${via}</dd></dl>
    <div class="dl-row">${confirmStep ? `<span class="he" style="font-weight:800">להוציא את השחקן?</span><button type="button" class="dl-btn red" data-act="kickyes">${ico("userx", 20, 2.4)}<span class="he">כן, להוציא</span></button>` : `<button type="button" class="dl-btn red" data-act="kick">${ico("userx", 20, 2.4)}<span class="he">הוצאה מהמשחק</span></button>`}<button type="button" class="dl-btn sec" data-act="popx" aria-label="סגירה">${ico("x", 20)}</button></div>`;
  root().appendChild(el);
  const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: innerWidth / 2, bottom: innerHeight / 3, top: 0, width: 0 };
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
  el.style.left = clamp(x, 8, innerWidth - w - 8) + "px"; el.style.top = y + "px";
  D.pop = { pid, anchor, el };
}
function closePop() { if (D.pop && D.pop.el) D.pop.el.remove(); D.pop = null; }
function openRoster() {
  closeConf();
  const el = document.createElement("div"); el.className = "dl-conf"; el.id = "dlRoster";
  el.innerHTML = `<div class="dl-card" style="max-width:860px;width:100%;text-align:start"><div class="dl-row"><h3 class="he" style="flex:1">שחקנים בחדר</h3><button type="button" class="dl-ib" data-act="rosterx" aria-label="סגירה">${ico("x", 22)}</button></div><div class="dl-players" id="dlRosterList"></div></div>`;
  el.addEventListener("click", e => { if (e.target === el) closeConf(); });
  root().appendChild(el); refreshRoster(true);
}
function refreshRoster(force) { const b = qs("#dlRosterList"); if (b) { if (force) b._sig = ""; fillTiles(b); } }
function confirmBox(text, ok, fn) {
  closeConf();
  const el = document.createElement("div"); el.className = "dl-conf"; el.id = "dlConf";
  el.innerHTML = `<div class="dl-card" role="alertdialog"><div class="dl-big he" style="font-size:24px">${esc(text)}</div><div class="dl-row" style="justify-content:center"><button type="button" class="dl-btn red" data-act="confok"><span class="he">${esc(ok)}</span></button><button type="button" class="dl-btn sec" data-act="confno"><span class="he">ביטול</span></button></div></div>`;
  root().appendChild(el); D.confFn = fn;
}
function closeConf() { qsa("#duel .dl-conf").forEach(x => x.remove()); D.confFn = null; }
function openLB() {
  if (!H) return; closeLB();
  const el = document.createElement("div"); el.className = "dl-lb"; el.id = "dlLB"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "קוד QR גדול");
  el.innerHTML = `<canvas id="dlLBQr"></canvas><div class="dl-code">${digits(H.code)}</div><div class="dl-url">${ico("link", 22, 2.6)}<span>${esc(joinShown(H.code))}</span></div>`;
  root().appendChild(el); qrInto(qs("#dlLBQr"), H.code);
  el.addEventListener("click", closeLB);
}
function closeLB() { const el = qs("#dlLB"); if (el) el.remove(); }
function toast(txt) {
  const r = root(); let el = qs(".dl-toast", r);
  if (!el) { el = document.createElement("div"); el.className = "dl-toast"; el.setAttribute("role", "status"); r.appendChild(el); }
  el.textContent = txt; clearTimeout(D.toastT); D.toastT = setTimeout(() => el.remove(), 2600);
}
let FR = 0;
function frame() {
  if (!D.open) { D.raf = 0; return; }
  FR++;
  const t = now();
  const heavy = D.canvases.length > 4;
  if (!heavy || FR % 2 === 0) D.canvases.forEach(c => { try { const V = c.V(); if (V) drawArena(c.cv, V, t); } catch (e) { if (!c.err) { c.err = 1; console.warn(e); } } });
  if (D.tick) try { D.tick(t); } catch (e) {}
  if (H && D.upd && FR % 15 === 0) try { D.upd(false); } catch (e) {}
  if (H && D.pop == null && FR % 30 === 0) refreshRoster();
  D.raf = requestAnimationFrame(frame);
}
window.addEventListener("keydown", e => {
  if (!D.open) return;
  const tg = e.target, typing = tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA");
  if (e.key === "Escape") { closeLB(); closePop(); closeConf(); }
  if (!typing && P && P.st && P.st.m && /^[1-3]$/.test(e.key)) playerAnswer(+e.key - 1);
  if (!typing) e.stopPropagation();   // keep the maze's own shortcuts (P, S, F, M…) quiet behind the duel
}, true);

/* ---------- boot ---------- */
function boot() {
  const btn = document.getElementById("duelOpenBtn");
  if (btn) btn.addEventListener("click", () => { show("menu"); music("menu"); });
  const code = (URLP.get("duel") || "").replace(/\D/g, "");
  if (code.length === 6) show("pjoin", { code });
}
GMD.open = () => show("menu");
Object.defineProperty(GMD, "host", { get() { return H ? { code: H.code, status: H.status, ph: H.ph, battle: H.battle, set: H.set, players: [...H.players.values()].map(p => ({ pid: p.pid, name: p.name, on: p.on, w: p.w, d: p.d, l: p.l, dealt: p.dealt })), queue: H.queue.slice(), focus: H.focus, matches: H.matches.map(m => ({ id: m.id, ph: m.ph, r: m.r, rn: m.rn, sd: m.sd, names: m.s.map(x => x.name), cids: m.s.map(x => x.cid), hp: m.s.map(x => x.hp), picks: m.s.map(x => x.pick), correct: m.q ? m.q.correct : -1, res: m.res, win: m.win, why: m.why })) } : null; } });
Object.defineProperty(GMD, "player", { get() { return P ? { pid: P.pid, name: P.name, code: P.code, status: P.status, st: P.st } : null; } });
Object.defineProperty(GMD, "view", { get() { return D.open ? curView() : ""; } });
GMD.forceRes = (mid, picks) => { if (!H) return; const m = H.matches.find(x => x.id === mid); if (!m || m.ph !== "q") return; m.s.forEach((x, i) => { x.pick = picks[i]; x.ms = 500 + i * 300; }); hostResolve(m); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
