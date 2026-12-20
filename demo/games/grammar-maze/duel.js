/* Grammar Maze 2.7.0 — Duel mode (player vs player).
   Every player answers on their own phone. Each round both duellists get the same grammar question:
   both right -> the swords clash (no damage); one right -> that player hits the other (one heart);
   both wrong -> both swing and miss. A duel ends when a player has no hearts left, or after N rounds (most hearts wins).
   Rooms: same proven stack as Word Race (PeerJS host-authoritative, ntfy fallback) - see duel-net.js. No Firebase.
   The host (teacher / projector) holds the questions and the answers and decides every round.
   2.6.2 (2.5.1 duel work): on the phones the duel is first person - the opponent stands in front of you in the maze tunnel (the maze's own 3D renderer).
   Each player picks a character (art: Imagina, pvp/); the rival sees that character standing in the tunnel.
   2.6.3: single player against a computer opponent (065-solo.js), no network.
   2.6.4: vs the computer the round resolves the moment you answer (no waiting for the opponent).
   2.7.0: the teacher can split the class into 2 or 3 teams (automatic, random, or by hand: tap a player then a team, or drag),
   every phone shows its team, duels are always between different teams, and the teams score points (win = 1, draw = 1/2 each).
   The room transport is the same relay stack as Word Race 1.0.15 (see duel-net.js).
   Sounds are synthesised live with WebAudio (no recorded samples). © 2026 Amir · Englishia */
(function () {
"use strict";
const DV = "2.7.6";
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
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  shuffle: '<path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>'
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
#duel .dl-clock{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:118px;min-height:58px;padding:4px 16px;border-radius:999px;border:2px solid transparent;font-size:clamp(32px,8.5vw,46px);line-height:1;font-weight:900;color:#fff;direction:ltr;visibility:hidden}
#duel .dl-clock.on{visibility:visible;background:rgba(10,12,18,.82);border-color:var(--gold,#ffd04a);box-shadow:0 0 0 3px rgba(0,0,0,.35),0 4px 18px rgba(0,0,0,.45)}
#duel .dl-clock svg{width:.78em;height:.78em;color:var(--gold,#ffd04a)}
#duel .dl-clock b{font-variant-numeric:tabular-nums;min-width:1.3em;text-align:center}
#duel .dl-clock.low{border-color:var(--blood,#e0574e);color:#ffd9d4;animation:dlClockPulse .9s ease-in-out infinite}
#duel .dl-clock.low svg{color:var(--blood,#e0574e)}
@keyframes dlClockPulse{50%{transform:scale(1.08);background:rgba(120,20,16,.85)}}
@media (prefers-reduced-motion:reduce){#duel .dl-clock.low{animation:none}}
#duel .dl-qbox .dl-clock{font-size:clamp(34px,3.4vw,64px);min-height:64px}
#duel .dl-phone .dl-qtop{min-height:62px;font-size:clamp(17px,4.6vw,22px)}
#duel .dl-tbar{height:14px;border-radius:999px;background:rgba(0,0,0,.4);overflow:hidden;margin-top:10px}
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
#duel img.dl-av{display:block;width:64px;height:64px;border-radius:12px;object-fit:cover;background:#1a1f2a;-webkit-user-drag:none;user-select:none}
#duel .dl-pt img.dl-av{width:64px;height:64px}
#duel .dl-podium img.dl-av{width:72px;height:72px;margin:0 auto 4px;border:2px solid var(--line,rgba(234,217,174,.28))}
#duel .dl-hpbar .chip img.dl-av{width:34px;height:34px;border-radius:9px;border:1.5px solid var(--line,rgba(234,217,174,.28))}
#duel .dl-me-av img.dl-av.big{width:148px;height:148px;border-radius:20px;margin:0 auto 6px;border:2px solid var(--gold,#ffd04a)}
#duel .dl-avrole{font-size:17px;font-weight:800;color:var(--torch,#f2a33a);letter-spacing:.04em;margin:-2px 0 6px}
#duel .dl-pick .dl-card{max-width:980px;margin:0 auto}
#duel .dl-pick-t{font-family:Metamorphous,Georgia,serif;font-weight:400;font-size:clamp(28px,6vw,44px);margin:2px 0 4px;direction:ltr;text-align:center}
#duel .dl-pick-s{font-size:clamp(17px,4.2vw,21px);text-align:center;margin:0 0 12px}
#duel .dl-avgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 14px;direction:ltr}
@media (min-width:700px){#duel .dl-avgrid{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}}
#duel .dl-avc{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 8px 10px;border-radius:16px;background:rgba(0,0,0,.28);border:2px solid var(--line,rgba(234,217,174,.28));color:inherit;font:inherit;cursor:pointer;touch-action:manipulation;transition:transform .12s,border-color .12s,box-shadow .12s}
#duel .dl-avc .ph{display:block;width:100%;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#2c3446,#141923)}
#duel .dl-avc .ph img.dl-av{width:100%;height:100%;border-radius:0;background:none}
#duel .dl-avc .nm{font-size:clamp(19px,4.8vw,24px);font-weight:800;margin-top:6px;color:#fff}
#duel .dl-avc .rl{font-size:clamp(13px,3.4vw,15px);font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--torch,#f2a33a)}
#duel .dl-avc .ok{position:absolute;top:8px;right:8px;width:30px;height:30px;border-radius:50%;background:var(--gold,#ffd04a);display:none;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.5)}
#duel .dl-avc.on{border-color:var(--gold,#ffd04a);box-shadow:0 0 0 2px var(--gold,#ffd04a),0 0 22px rgba(255,208,74,.35);transform:translateY(-2px)}
#duel .dl-avc.on .ok{display:flex}
#duel .dl-avc:focus-visible{outline:3px solid #fff;outline-offset:2px}
#duel .dl-pick .dl-btn.wide{margin-top:8px}
#duel .dl-solo h2{display:flex;align-items:center;gap:10px;justify-content:center;font-size:clamp(26px,6vw,36px);margin:2px 0 4px}
#duel .dl-solo h3{font-size:20px;margin:16px 0 8px}
#duel .dl-solo-s{font-size:clamp(17px,4.4vw,20px);text-align:center;margin:0 0 8px}
#duel .dl-solo-n{font-size:15px;text-align:center}
#duel .dl-avrow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;direction:ltr}
#duel .dl-avrow[data-row="npc"]{grid-template-columns:repeat(3,minmax(0,1fr))}
@media (min-width:700px){#duel .dl-avrow{grid-template-columns:repeat(8,minmax(0,1fr))}#duel .dl-avrow[data-row="npc"]{grid-template-columns:repeat(9,minmax(0,1fr))}}
#duel .dl-avs{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px 8px;border-radius:14px;border:2px solid var(--line,rgba(234,217,174,.28));background:rgba(0,0,0,.25);color:inherit;font:inherit;font-weight:800;font-size:15px;cursor:pointer;touch-action:manipulation}
#duel .dl-avs img.dl-av,#duel .dl-avs .rndi{width:100%;height:auto;aspect-ratio:1/1;max-width:72px;border-radius:10px}
#duel .dl-avs .rndi{display:flex;align-items:center;justify-content:center;background:#1a1f2a;color:var(--torch,#f2a33a)}
#duel .dl-avs.on{border-color:var(--gold,#ffd04a);box-shadow:0 0 0 2px var(--gold,#ffd04a)}
#duel .dl-avs[disabled]{opacity:.3;cursor:not-allowed}
#duel .dl-diffs{display:grid;grid-template-columns:1fr;gap:8px}
@media (min-width:700px){#duel .dl-diffs{grid-template-columns:repeat(3,1fr)}}
#duel .dl-diff{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:start;padding:12px 14px;border-radius:14px;border:2px solid var(--line,rgba(234,217,174,.28));background:rgba(0,0,0,.25);color:inherit;font:inherit;cursor:pointer;min-height:64px}
#duel .dl-diff b{font-size:22px}
#duel .dl-diff small{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--torch,#f2a33a)}
#duel .dl-diff span{font-size:16px;color:var(--muted,#b9b09b)}
#duel .dl-diff.on{border-color:var(--gold,#ffd04a);box-shadow:0 0 0 2px var(--gold,#ffd04a);background:rgba(255,208,74,.08)}
#duel .dl-solend .dl-big{display:flex;align-items:center;justify-content:center;gap:10px}
#duel .dl-big.good{color:var(--moss,#8fbf63)}#duel .dl-big.bad{color:var(--blood,#e0574e)}#duel .dl-big.gold{color:var(--gold,#ffd04a)}
#duel .dl-sress{display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0 14px;direction:ltr}
#duel .dl-sres{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;border-radius:16px;border:2px solid var(--line,rgba(234,217,174,.28));min-width:130px}
#duel .dl-sres.win{border-color:var(--gold,#ffd04a);box-shadow:0 0 20px rgba(255,208,74,.25)}
#duel .dl-sres img.dl-av{width:110px;height:110px;border-radius:14px}
#duel .dl-sres b{font-size:20px}
#duel .dl-vs{font-family:Metamorphous,Georgia,serif;font-size:28px;color:var(--torch,#f2a33a)}
#duel .dl-solend .dl-btn.wide{margin-top:8px}
@media (min-width:900px) and (min-height:700px){#duel .dl-phone .dl-fp{height:min(46vh,460px)}}
#duel .dl-fp{position:relative;width:100%;height:min(36vh,300px);min-height:190px;border-radius:14px;overflow:hidden;border:1.5px solid var(--line,rgba(234,217,174,.28));background:#000;direction:ltr}
#duel .dl-fp canvas.dl-fpfx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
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
/* 2.7.0 teams */
#duel .dl-plcard{grid-column:1/-1}
#duel .dl-ttools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:4px 0 6px}
#duel .dl-tsplit{font-size:clamp(20px,1.9vw,28px);margin-inline-end:auto}
#duel .dl-tsplit b{color:var(--gold,#ffd04a)}
#duel .dl-ttools .dl-btn{min-height:60px;font-size:clamp(19px,1.8vw,26px)}
#duel .dl-thelp{font-size:clamp(18px,1.7vw,26px);color:var(--parch,#ead9ae);margin:8px 0 10px}
#duel .dl-thelp b{color:#fff}
#duel .dl-tcols{display:grid;grid-template-columns:repeat(var(--n,2),minmax(0,1fr));gap:16px}
@media (max-width:760px){#duel .dl-tcols{grid-template-columns:1fr}}
#duel .dl-tcol{--tc:#5db2ff;position:relative;border:3px solid var(--tc);border-radius:20px;background:rgba(0,0,0,.28);padding:12px 14px 16px;min-height:260px;transition:background .12s,box-shadow .12s}
#duel .dl-tcol.t1{--tc:#ffa23d}#duel .dl-tcol.t2{--tc:#6fd37a}
#duel .dl-tcol.pick{cursor:pointer;border-style:dashed}
#duel .dl-tcol.over{background:rgba(255,255,255,.1);box-shadow:0 0 0 5px var(--tc)}
#duel .dl-thead{display:flex;align-items:center;gap:12px;color:var(--tc);font-weight:800;font-size:clamp(26px,2.6vw,44px);padding-bottom:10px}
#duel .dl-thead .num{display:inline-flex;align-items:center;justify-content:center;width:1.45em;height:1.45em;border-radius:50%;background:var(--tc);color:#101820;font-size:.8em}
#duel .dl-thead .cnt{margin-inline-start:auto;background:rgba(0,0,0,.4);border-radius:999px;padding:0 16px;color:#fff;font-size:.9em}
#duel .dl-tlist{display:grid;gap:10px}
#duel .dl-tp{display:flex;align-items:center;gap:14px;width:100%;min-height:68px;padding:8px 14px;border-radius:16px;border:3px solid transparent;background:rgba(255,255,255,.09);color:#fff;font:inherit;font-weight:800;font-size:clamp(22px,2.1vw,34px);text-align:start;cursor:grab;touch-action:manipulation}
#duel .dl-tp:hover{background:rgba(255,255,255,.16)}
#duel .dl-tp .nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#duel .dl-tp.sel{border-color:#fff;background:rgba(255,255,255,.24);box-shadow:0 0 0 4px var(--tc)}
#duel .dl-tp.offl{opacity:.5}
#duel .dl-tp.dragging{opacity:.35}
#duel .dl-tp img.dl-av{width:48px;height:48px;flex:none}
#duel .dl-tempty{color:var(--muted,#b9b09b);font-size:clamp(18px,1.6vw,24px);margin:10px 0;text-align:center}
#duel .dl-there{position:absolute;inset-inline:14px;bottom:12px;display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border-radius:14px;background:var(--tc);color:#101820;font-weight:800;font-size:clamp(20px,1.9vw,28px);pointer-events:none}
#duel .dl-tcol.pick .dl-tlist{padding-bottom:64px}
#duel .dl-tsum{margin-top:12px;font-size:clamp(19px,1.8vw,26px);color:var(--parch,#ead9ae)}
#duel .dl-tmsg{min-height:1.4em;margin-top:8px;color:#ff8a80;font-weight:800;font-size:clamp(20px,2vw,30px)}
#duel .dl-td{display:inline-block;width:.7em;height:.7em;border-radius:50%;margin-inline-end:.4em;background:#5db2ff;vertical-align:baseline}
#duel .dl-td.t1{background:#ffa23d}#duel .dl-td.t2{background:#6fd37a}
#duel .dl-tbarx{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 12px}
#duel .dl-tpill{display:inline-flex;align-items:center;gap:6px;padding:8px 18px;border-radius:999px;background:rgba(0,0,0,.35);border:2px solid #5db2ff;font-weight:800;font-size:clamp(19px,2vw,32px)}
#duel .dl-tpill.t1{border-color:#ffa23d}#duel .dl-tpill.t2{border-color:#6fd37a}
#duel .dl-tpill b{color:var(--gold,#ffd04a)}
#duel .dl-pt.tm{border-width:3px;border-color:#5db2ff}#duel .dl-pt.tm.t1{border-color:#ffa23d}#duel .dl-pt.tm.t2{border-color:#6fd37a}
#duel .dl-tr .n{white-space:normal;overflow:visible;line-height:1.25}#duel .dl-tr .muted{display:block;font-size:.8em;font-weight:600}#duel .dl-tr{border-inline-start:8px solid #5db2ff}#duel .dl-tr.t1{border-inline-start-color:#ffa23d}#duel .dl-tr.t2{border-inline-start-color:#6fd37a}
#duel .dl-tnote{font-size:clamp(15px,1.4vw,20px)}
#duel .dl-tchip{display:inline-flex;align-items:center;gap:6px;padding:2px 12px 2px 4px;border-radius:999px;border:2px solid #5db2ff;color:#5db2ff;font-weight:800;font-size:.9em;background:rgba(0,0,0,.35)}
#duel .dl-tchip b{display:inline-flex;align-items:center;justify-content:center;width:1.5em;height:1.5em;border-radius:50%;background:#5db2ff;color:#101820}
#duel .dl-tchip.t1{border-color:#ffa23d;color:#ffa23d}#duel .dl-tchip.t1 b{background:#ffa23d}
#duel .dl-tchip.t2{border-color:#6fd37a;color:#6fd37a}#duel .dl-tchip.t2 b{background:#6fd37a}
#duel .dl-tline{text-align:center;min-height:0}
#duel .dl-myteam{--tc:#5db2ff;border:3px solid var(--tc);border-radius:18px;background:rgba(0,0,0,.3);padding:10px 14px;margin:6px 0 10px}
#duel .dl-myteam.t1{--tc:#ffa23d}#duel .dl-myteam.t2{--tc:#6fd37a}
#duel .dl-myteam .lbl{font-size:17px;color:var(--parch,#ead9ae)}
#duel .dl-myteam .big{font-size:clamp(30px,8vw,44px);font-weight:800;color:var(--tc);line-height:1.2}
#duel .dl-myteam .num{display:inline-flex;align-items:center;justify-content:center;width:1.4em;height:1.4em;border-radius:50%;background:var(--tc);color:#101820;font-size:.75em}
#duel .dl-myteam .sub{font-size:19px;color:#fff}
#duel .dl-myteam .mates{font-size:16px;color:var(--muted,#b9b09b);margin-top:4px}
#duel .dl-hpbar .nm.t0{color:#5db2ff}#duel .dl-hpbar .nm.t1{color:#ffa23d}#duel .dl-hpbar .nm.t2{color:#6fd37a}


/* 2.7.6 */
#duel .dl-away{text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:#e0574e;opacity:.6}
#duel .dl-awaydot{display:inline-block;width:.55em;height:.55em;border-radius:50%;background:#e0574e;margin-inline-start:5px;vertical-align:middle}
#duel .dl-awaytag{display:block;font-style:normal;font-size:12px;color:#ff9a90;font-weight:700}
#duel .dl-pt.away .nm{text-decoration:line-through;text-decoration-color:#e0574e}
#duel .dl-press{margin:6px auto 0;text-align:center;font-weight:900;font-size:clamp(18px,2vw,30px);color:#ffd9d4;background:rgba(150,25,20,.85);border:2px solid #e0574e;border-radius:12px;padding:4px 14px;animation:dlPressPulse .5s ease-in-out infinite}
#duel .dl-phone .dl-press{font-size:clamp(18px,5vw,24px)}
@keyframes dlPressPulse{50%{background:rgba(220,40,30,.95);transform:scale(1.03)}}
#duel .dl-clock.press{border-color:#ff3b30!important;color:#fff!important;background:rgba(170,20,15,.92)!important;animation:dlPressPulse .45s ease-in-out infinite}
#duel .dl-clock.press svg{color:#fff!important}
#duel .dl-tbar.press i{background:#ff3b30}
#duel .dl-pressclock{color:#ff6b60;font-weight:900;animation:dlPressPulse .5s ease-in-out infinite}
#duel .dl-phone.dl-urgent{box-shadow:inset 0 0 0 4px rgba(255,59,48,.8)}
#duel .dl-gnote{font-size:clamp(14px,1.2vw,20px);color:#ffd9a0;border:1px solid rgba(242,163,58,.5);border-radius:999px;padding:2px 12px}
#duel .dl-kohead{display:flex;gap:14px;align-items:baseline;justify-content:center;flex-wrap:wrap;margin:4px 0}
#duel .dl-kostage{font-weight:900;font-size:clamp(22px,2.4vw,40px);color:var(--gold,#ffd04a)}
#duel .dl-kb{display:flex;gap:10px;justify-content:center;align-items:flex-start;overflow-x:auto;padding:4px 2px 8px;direction:rtl}
#duel .kb-col{flex:0 0 auto;min-width:150px;display:flex;flex-direction:column;gap:5px}
#duel .kb-h{font-weight:800;text-align:center;color:var(--gold,#ffd04a);font-size:clamp(15px,1.3vw,22px)}
#duel .kb-m{display:flex;align-items:center;gap:5px;justify-content:center;background:rgba(0,0,0,.28);border-radius:9px;padding:3px 7px;flex-wrap:wrap}
#duel .kb-v{font-size:.7em;opacity:.6}
#duel .kb-p{font-weight:800;font-size:clamp(14px,1.2vw,21px);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#duel .dl-kb.compact .kb-p{font-size:clamp(13px,1.05vw,18px)}
#duel .dl-kb.compact .kb-col{min-width:120px}
#duel .kb-p.win{color:#b6e38f}
#duel .kb-p.out{opacity:.5;text-decoration:line-through}
#duel .kb-p.dl-away{text-decoration:line-through;text-decoration-color:#e0574e;opacity:.6}
#duel .kb-by{font-size:.75em;color:#ffd9a0}
#duel .dl-konext{font-size:clamp(18px,1.8vw,30px);text-align:center}
#duel .dl-kohead-p{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 8px;border:2px solid var(--gold,#ffd04a);border-radius:14px;margin-bottom:6px;text-align:center}
#duel .dl-kotag{font-weight:800;font-size:clamp(17px,4.6vw,22px)}
#duel .dl-kotag.out{color:#ff9a90}
#duel .dl-watchlist{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0}
#duel .dl-wchip{font:inherit;font-weight:700;font-size:15px;padding:6px 10px;border-radius:999px;border:1.5px solid var(--line,rgba(234,217,174,.28));background:rgba(0,0,0,.3);color:inherit}
#duel .dl-wchip.on{border-color:var(--gold,#ffd04a)}
#duel .dl-kopod .pl{font-weight:900;font-size:clamp(16px,1.6vw,26px);color:var(--gold,#ffd04a)}
#duel .dl-kopod .pp{display:flex;flex-direction:column;align-items:center}
#duel .dl-kopod.phone{gap:6px}
#duel .dl-kopod.phone .pd{min-width:0;flex:1}
#duel .dl-kopod.phone .blk{width:100%;max-width:100px}
#duel .dl-kopod .pn.me{color:var(--gold,#ffd04a);text-decoration:underline}
#duel .dl-big.bad{color:#ff9a90}#duel .dl-big.good{color:#b6e38f}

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
    const awayI = !!(V && V.away && V.away[i]);
    g.lineWidth = fs * .22; g.strokeStyle = "rgba(0,0,0,.75)"; g.strokeText(nm, x, H * .1); g.fillStyle = awayI ? "#9a917f" : V && V.me === i ? "#ffd04a" : "#f3ead6"; g.fillText(nm, x, H * .1);
    if (awayI) { const w = g.measureText(nm).width, y = H * .1 - fs * .32; g.save(); g.strokeStyle = "#e0574e"; g.lineWidth = Math.max(2, fs * .09); g.beginPath(); g.moveTo(x - w / 2 - fs * .1, y); g.lineTo(x + w / 2 + fs * .1, y); g.stroke(); g.fillStyle = "#e0574e"; g.beginPath(); g.arc(x + w / 2 + fs * .45, y, fs * .16, 0, Math.PI * 2); g.fill(); g.restore(); }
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
/* ---------- characters (art: Imagina). Each player picks one; the rival sees it standing in the tunnel. ---------- */
const AVATARS = [null, { n: "Noa", r: "Explorer" }, { n: "Omar", r: "Knight" }, { n: "Maya", r: "Mage" }, { n: "Eitan", r: "Ranger" }, { n: "Layla", r: "Rogue" }, { n: "Alem", r: "Alchemist" }, { n: "Yasmin", r: "Bard" }, { n: "Rami", r: "Guardian" }];
const DEFAULT_AV = 2;   // used when a player has no 'avatar' field (older phone, or never picked)
const AV_DIR = "pvp/";
function avNorm(v) { v = +v; return v >= 1 && v <= 8 && Math.floor(v) === v ? v : 0; }
function avOr(v) { return avNorm(v) || DEFAULT_AV; }
function avPortrait(v, small) { return AV_DIR + (small ? "portrait-128/" : "portrait-256/") + "avatar-" + avOr(v) + ".png?v=" + DV; }
function avImg(v, cls, size) { const a = AVATARS[avOr(v)]; return `<img class="${cls || "dl-av"}" src="${avPortrait(v, size <= 96)}" alt="${esc(a.n)}" width="${size}" height="${size}" decoding="async" draggable="false">`; }
const AVS = {};
/* full-body sprite (256 px), loaded on demand; a red copy is made once for the hit flash */
function avSprite(v) {
  v = avOr(v); let s = AVS[v];
  if (s) return s.ok ? s : null;
  s = AVS[v] = { img: new Image(), ok: false, red: null, b: [0, 17, 256, 223] };
  s.img.decoding = "async";
  s.img.onload = () => {
    try {
      const c = document.createElement("canvas"), w = s.img.naturalWidth, h = s.img.naturalHeight; c.width = w; c.height = h;
      const g = c.getContext("2d"); g.drawImage(s.img, 0, 0);
      const d = g.getImageData(0, 0, w, h).data; let y0 = h, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 24) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (y1 > y0) s.b = [0, y0, w, y1 - y0 + 1];
      g.globalCompositeOperation = "source-atop"; g.fillStyle = "#ff3424"; g.fillRect(0, 0, w, h); s.red = c;
    } catch (e) {}
    s.ok = true;
  };
  // 2.6.3: Imagina's full 512 px sprite (sharp at DPR 3); the 256 px copy is the fallback
  s.img.onerror = () => { if (!s.fb) { s.fb = 1; s.img.src = AV_DIR + "sprite-256/avatar-" + v + ".png?v=" + DV; return; } s.bad = true; logEv("averr", { v }); };
  s.img.src = AV_DIR + "sprite-512/avatar-" + v + ".png?v=" + DV;
  return null;
}
/* ---------- 2.5.1: first-person duel on the phone ----------
   The opponent stands in front of you in the maze tunnel, exactly like a monster encounter.
   Nothing is re-implemented here: the maze's own first-person renderer (render3D / drawScene / proj,
   with whatever wall and floor textures the maze has) draws the tunnel and the opponent knight,
   because the opponent is handed to it as the current enemy (E) with its own draw function.
   This file only adds: the knight sprite, your own sword at the bottom of the screen, and the hit effects. */
const FP = { on: false, sv: null, box: null, fx: null, done: {}, dAt: {}, col: "#f08a2b", pose: { arm: .45, flash: 0, down: 0, cheer: 0, tr: null, ready: false, chest: null, head: null } };
function fpOK() {
  try { return typeof drawScene === "function" && typeof render3D === "function" && typeof resize === "function" && typeof view === "object" && !!cv && !!ctx && typeof burst === "function"; } catch (e) { return false; }
}
GMD.fp = FP;
const KNIGHT_FP = { name: "Rival", colors: ["#fff6c0", "#ffd04a", "#c9d2dc"], draw: (u, t) => fpRival(ctx, u, t) };
/* the rival: their chosen character as a billboard sprite (like the monsters). The class bot is the maze's own goblin.
   If the art has not loaded (or failed), the drawn knight stands in. */
function fpRival(g, u, t) {
  if (FP.bot && !avNorm(FP.av) && typeof ENEMIES !== "undefined" && ENEMIES[0] && ENEMIES[0].draw) return fpBot(g, u, t);
  const sp = avSprite(FP.av);
  if (sp) return fpSpriteDraw(g, u, t, sp);
  return fpKnight(g, u, t);
}
function fpBot(g, u, t) {
  const Q = FP.pose, fl = Q.flash || 0;
  g.save();
  if (Q.down > 0) { g.scale(1 + Q.down * .08, 1 - Q.down * .72); }
  g.rotate(clamp((Q.arm - .45) * .07, -.1, .16) * (1 - Q.down));
  if (fl > .1) g.filter = "sepia(1) saturate(6) hue-rotate(-40deg) brightness(1.2)";
  ENEMIES[0].draw(u, t);
  g.filter = "none";
  g.restore();
  fpMarks(g, u / 100, -90, Q);
}
function fpSpriteDraw(g, u, t, sp) {
  const Q = FP.pose, s = u / 100, fl = Q.flash || 0, HT = 88;   // ~0.88 world units tall, same convention as the monsters
  g.save(); g.scale(s, s);
  if (Q.down > 0) { g.scale(1 + Q.down * .08, 1 - Q.down * .72); g.rotate(-Q.down * .12); }
  const hop = Q.cheer > 0 ? -Math.abs(Math.sin(t * .008)) * 7 * Q.cheer : 0;
  g.translate(0, Math.sin(t * .004) * .8 + hop);
  g.rotate(clamp((Q.arm - .45) * .07, -.1, .16) * (1 - Q.down));   // body follows the swing: lean back to wind up, forward to strike
  const b = sp.b, k = HT / b[3], dw = b[2] * k;
  g.drawImage(sp.img, b[0], b[1], b[2], b[3], -dw / 2, -HT, dw, HT);
  if (fl > .02 && sp.red) { g.globalAlpha = Math.min(.72, fl * .78); g.drawImage(sp.red, b[0], b[1], b[2], b[3], -dw / 2, -HT, dw, HT); g.globalAlpha = 1; }
  if (Q.tr && Q.tr.al > .02) {   // whoosh of the rival's swing
    const tr = Q.tr, o = [], n = [], sc = HT / 100;
    for (let i = 0; i <= 16; i++) { const aa = lerp(tr.a0, tr.a1, i / 16), h = fpHand(aa); o.push([(h[0] + Math.sin(aa) * 62) * sc, (h[1] - Math.cos(aa) * 62) * sc]); n.push([(h[0] + Math.sin(aa) * 28) * sc, (h[1] - Math.cos(aa) * 28) * sc]); }
    fpRibbon(g, o, n, tr.al, 2);
  }
  g.restore();
  fpMarks(g, s, -HT, Q);
}
/* screen points for the effects layer + the READY bubble, for any rival drawing of height |top| (in s units) */
function fpMarks(g, s, top, Q) {
  g.save(); g.scale(s, s);
  try {
    const M = g.getTransform(), d = (typeof DPR === "number" && DPR) || 1;
    const tp = (x, y) => ({ x: (M.a * x + M.c * y + M.e) / d, y: (M.b * x + M.d * y + M.f) / d });
    Q.chest = tp(0, top * .6); Q.head = tp(0, top * 1.02);
  } catch (e) {}
  if (Q.ready && !Q.down) {
    const y = top - 16;
    g.fillStyle = "rgba(234,217,174,.95)"; g.beginPath(); if (g.roundRect) g.roundRect(-20, y, 40, 13, 6.5); else g.rect(-20, y, 40, 13); g.fill();
    g.fillStyle = "#1e1406"; g.font = "800 8px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("READY", 0, y + 6.8);
  }
  g.restore();
}
function fpMount(box) {
  if (!fpOK()) return false;
  try {
    if (!FP.sv) FP.sv = { mode: view.mode, cam: Object.assign({}, view.cam), E: E, fade: view.fade, sa: view.signsAlpha, fa: view.fightAns, banner: view.banner, red: view.red, parent: cv.parentNode, next: cv.nextSibling, style: cv.getAttribute("style") };
    box.insertBefore(cv, box.firstChild);
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    view.mode = "duel"; view.cam = { x: 6.5, y: 3.7, a: -Math.PI / 2, bob: 0, walk: 0 };
    view.fade = 0; view.signsAlpha = 0; view.banner = null; view.fightAns = null; view.red = 0; view.flash = 0; view.slash = 0; view.shake = 0; view.parts.length = 0;
    E = { type: KNIGHT_FP, x: 6.5, y: 2.88, dead: 0, lunge: 0, alpha: 1, sx: -999, sy: 0, duel: true };
    FP.on = true; FP.box = box; FP.fx = qs("canvas.dl-fpfx", box);
    resize();
    logEv("fp", { on: 1 });
    return true;
  } catch (e) { console.warn(e); fpUnmount(); return false; }
}
function fpUnmount() {
  const s = FP.sv; if (!s) { FP.on = false; return; }
  FP.on = false; FP.box = null; FP.fx = null; FP.sv = null;
  try {
    if (s.parent) s.parent.insertBefore(cv, s.next && s.next.parentNode === s.parent ? s.next : null);
    if (s.style == null) cv.removeAttribute("style"); else cv.setAttribute("style", s.style);
    view.mode = s.mode; view.cam = s.cam; view.fade = s.fade; view.signsAlpha = s.sa; view.fightAns = s.fa; view.banner = s.banner; view.red = s.red;
    view.shake = 0; view.flash = 0; view.slash = 0; view.parts.length = 0;
    if (E && E.duel) E = s.E;
    resize();
    logEv("fp", { on: 0 });
  } catch (e) { console.warn(e); }
}
/* where the opponent's hand is for a given sword angle (0 = blade straight up, + = towards the viewer's right) */
const FP_HAND = [[-.7, -27, -94], [.45, -15, -52], [1.3, -8, -66], [2.4, 4, -48]];
function fpHand(a) {
  const T = FP_HAND; if (a <= T[0][0]) return [T[0][1], T[0][2]];
  for (let i = 1; i < T.length; i++) if (a <= T[i][0]) { const k = (a - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return [lerp(T[i - 1][1], T[i][1], k), lerp(T[i - 1][2], T[i][2], k)]; }
  const L = T[T.length - 1]; return [L[1], L[2]];
}
/* the opponent knight, seen from the front. Drawn by the maze renderer: feet at (0,0), u = pixels per metre */
function fpKnight(g, u, t) {
  const Q = FP.pose, s = u * 1.0 / 100, fl = Q.flash || 0;
  const C = c => fl > .02 ? mixCol(c, "#ff3b30", Math.min(.75, fl * .8)) : c;
  const team = FP.col || "#f08a2b", dark = mixCol(team, "#000000", .45);
  g.save();
  g.scale(s, s);
  const bob = Math.sin(t * .004) * 1.2;
  if (Q.down > 0) { g.translate(0, 0); g.scale(1 + Q.down * .08, 1 - Q.down * .72); g.rotate(-Q.down * .12); }
  g.lineJoin = "round"; g.lineCap = "round";
  const steel = (y0, y1) => { const gr = g.createLinearGradient(-20, y0, 20, y1); gr.addColorStop(0, C("#c9d2dc")); gr.addColorStop(.5, C("#8d96a3")); gr.addColorStop(1, C("#4d5561")); return gr; };
  // legs + boots
  g.fillStyle = steel(-40, 0); g.fillRect(-15, -38, 10, 32); g.fillRect(5, -38, 10, 32);
  g.fillStyle = C("#2a2420"); g.fillRect(-17, -8, 13, 8); g.fillRect(4, -8, 13, 8);
  g.fillStyle = C("#b8c1cc"); g.beginPath(); g.arc(-10, -24, 4.5, 0, 7); g.arc(10, -24, 4.5, 0, 7); g.fill();
  g.translate(0, bob);
  // body: breastplate + tabard
  g.fillStyle = steel(-80, -40); g.beginPath(); g.moveTo(-21, -76); g.lineTo(21, -76); g.lineTo(18, -42); g.lineTo(-18, -42); g.closePath(); g.fill();
  g.fillStyle = C(team); g.beginPath(); g.moveTo(-13, -72); g.lineTo(13, -72); g.lineTo(19, -30); g.lineTo(-19, -30); g.closePath(); g.fill();
  g.strokeStyle = C(dark); g.lineWidth = 1.6; g.stroke();
  g.fillStyle = C("#d9b13b"); g.fillRect(-2, -66, 4, 22); g.fillRect(-8, -60, 16, 4);
  g.fillStyle = C("#4a3020"); g.fillRect(-19, -45, 38, 5); g.fillStyle = C("#d9b13b"); g.fillRect(-3, -46, 6, 7);
  // shield arm (viewer's right)
  g.strokeStyle = steel(-75, -50); g.lineWidth = 8; g.beginPath(); g.moveTo(21, -70); g.lineTo(27, -56); g.stroke();
  g.fillStyle = C(dark); g.beginPath(); g.moveTo(15, -72); g.lineTo(39, -72); g.lineTo(39, -56); g.lineTo(27, -36); g.lineTo(15, -56); g.closePath(); g.fill();
  g.strokeStyle = C("#d9b13b"); g.lineWidth = 2.2; g.stroke();
  g.fillStyle = C(team); g.beginPath(); g.moveTo(20, -68); g.lineTo(34, -68); g.lineTo(34, -57); g.lineTo(27, -44); g.lineTo(20, -57); g.closePath(); g.fill();
  // pauldrons, neck, helmet, plume
  g.fillStyle = steel(-80, -64); g.beginPath(); g.ellipse(-22, -72, 9, 7, -.2, 0, 7); g.ellipse(22, -72, 9, 7, .2, 0, 7); g.fill();
  g.fillStyle = C("#3a3f47"); g.fillRect(-5, -82, 10, 7);
  g.fillStyle = C(team); g.beginPath(); g.moveTo(-2, -101); g.bezierCurveTo(4, -116, 20, -114, 22, -96); g.bezierCurveTo(16, -104, 8, -104, 3, -99); g.closePath(); g.fill();
  g.fillStyle = steel(-104, -78); g.beginPath(); if (g.roundRect) g.roundRect(-11, -103, 22, 24, 8); else g.rect(-11, -103, 22, 24); g.fill();
  g.strokeStyle = C("#3a3f47"); g.lineWidth = 1.2; g.stroke();
  g.fillStyle = "#10151c"; g.fillRect(-9, -94, 18, 4);
  g.save(); g.shadowColor = fl > .1 ? "#ff5040" : "#ffd04a"; g.shadowBlur = 6; g.fillStyle = fl > .1 ? "#ff7060" : "#ffe08a"; g.fillRect(-6, -93, 3, 2); g.fillRect(3, -93, 3, 2); g.restore();
  g.strokeStyle = "#10151c"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -89); g.lineTo(0, -81); g.stroke();
  // sword arm (viewer's left) + sword
  const a = Q.cheer > 0 ? lerp(Q.arm, -.15, Q.cheer) : Q.arm;
  const [hx, hy] = fpHand(a), dx = Math.sin(a), dy = -Math.cos(a), px = -dy, py = dx;
  if (Q.tr && Q.tr.al > .02) {   // whoosh trail of the opponent's blade
    const tr = Q.tr, o = [], n = [];
    for (let i = 0; i <= 16; i++) { const aa = lerp(tr.a0, tr.a1, i / 16), h = fpHand(aa); o.push([h[0] + Math.sin(aa) * 66, h[1] - Math.cos(aa) * 66]); n.push([h[0] + Math.sin(aa) * 30, h[1] - Math.cos(aa) * 30]); }
    fpRibbon(g, o, n, tr.al, 2);
  }
  g.strokeStyle = steel(-80, -50); g.lineWidth = 8; g.beginPath(); g.moveTo(-22, -70); g.quadraticCurveTo((-22 + hx) / 2 - 6, (-70 + hy) / 2 + 4, hx, hy); g.stroke();
  // blade
  const L = 60, bx = hx + dx * 7, by = hy + dy * 7;
  const bg = g.createLinearGradient(bx - px * 3, by - py * 3, bx + px * 3, by + py * 3); bg.addColorStop(0, "#f4f8ff"); bg.addColorStop(.5, "#c2ccd8"); bg.addColorStop(1, "#7d8795");
  g.fillStyle = bg; g.beginPath(); g.moveTo(bx - px * 3, by - py * 3); g.lineTo(bx + dx * (L - 7) - px * 2.4, by + dy * (L - 7) - py * 2.4); g.lineTo(bx + dx * L, by + dy * L); g.lineTo(bx + dx * (L - 7) + px * 2.4, by + dy * (L - 7) + py * 2.4); g.lineTo(bx + px * 3, by + py * 3); g.closePath(); g.fill();
  g.strokeStyle = "rgba(30,36,46,.8)"; g.lineWidth = .9; g.stroke();
  g.strokeStyle = "#d9b13b"; g.lineWidth = 3.4; g.beginPath(); g.moveTo(bx - px * 8, by - py * 8); g.lineTo(bx + px * 8, by + py * 8); g.stroke();
  g.strokeStyle = "#4a3020"; g.lineWidth = 3; g.beginPath(); g.moveTo(hx - dx * 5, hy - dy * 5); g.lineTo(bx, by); g.stroke();
  g.fillStyle = steel(hy - 6, hy + 6); g.beginPath(); g.arc(hx, hy, 5, 0, 7); g.fill();
  // screen positions (CSS px) for the effects layer
  try {
    const M = g.getTransform(), d = (typeof DPR === "number" && DPR) || 1;
    const tp = (x, y) => ({ x: (M.a * x + M.c * y + M.e) / d, y: (M.b * x + M.d * y + M.f) / d });
    Q.chest = tp(0, -60); Q.head = tp(0, -118); Q.tip = tp(bx + dx * L, by + dy * L);
  } catch (e) {}
  if (Q.ready && !Q.down) {   // the opponent has answered
    g.fillStyle = "rgba(234,217,174,.95)"; g.beginPath(); if (g.roundRect) g.roundRect(-20, -134, 40, 13, 6.5); else g.rect(-20, -134, 40, 13); g.fill();
    g.fillStyle = "#1e1406"; g.font = "800 8px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("READY", 0, -127.2);
  }
  g.restore();
}
/* a fading motion ribbon between two edges of a swing (outer = blade tip path) */
function fpRibbon(g, o, n, al, lw) {
  if (o.length < 2) return;
  g.save();
  const a0 = o[0], a1 = o[o.length - 1], gr = g.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
  gr.addColorStop(0, "rgba(220,235,255,0)"); gr.addColorStop(1, `rgba(220,235,255,${.42 * al})`);
  g.fillStyle = gr; g.beginPath(); g.moveTo(o[0][0], o[0][1]); o.forEach(p => g.lineTo(p[0], p[1])); for (let i = n.length - 1; i >= 0; i--) g.lineTo(n[i][0], n[i][1]); g.closePath(); g.fill();
  const gs = g.createLinearGradient(a0[0], a0[1], a1[0], a1[1]); gs.addColorStop(0, "rgba(255,255,255,0)"); gs.addColorStop(1, `rgba(255,255,255,${.9 * al})`);
  g.strokeStyle = gs; g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); g.moveTo(o[0][0], o[0][1]); o.forEach(p => g.lineTo(p[0], p[1])); g.stroke();
  g.restore();
}
/* your own sword, from the bottom-right corner of the screen */
function fpSword(g, W, H, hx, hy, a, L, glow) {
  const dx = Math.sin(a), dy = -Math.cos(a), px = -dy, py = dx, w = H * .04;
  // forearm + gauntlet
  g.save(); g.lineCap = "round";
  const ag = g.createLinearGradient(hx, hy, W, H * 1.2); ag.addColorStop(0, "#9aa4b1"); ag.addColorStop(1, "#3d444f");
  g.strokeStyle = ag; g.lineWidth = H * .13; g.beginPath(); g.moveTo(hx + H * .03, hy + H * .04); g.lineTo(hx + W * .3, hy + H * .45); g.stroke();
  g.fillStyle = "#6c7581"; g.beginPath(); g.ellipse(hx, hy, H * .075, H * .065, a, 0, 7); g.fill();
  g.strokeStyle = "rgba(20,24,30,.6)"; g.lineWidth = 2; g.stroke();
  // grip + crossguard
  g.strokeStyle = "#4a3020"; g.lineWidth = H * .035; g.beginPath(); g.moveTo(hx - dx * H * .07, hy - dy * H * .07); g.lineTo(hx + dx * H * .06, hy + dy * H * .06); g.stroke();
  const gx = hx + dx * H * .07, gy = hy + dy * H * .07;
  g.strokeStyle = "#d9b13b"; g.lineWidth = H * .03; g.beginPath(); g.moveTo(gx - px * H * .1, gy - py * H * .1); g.lineTo(gx + px * H * .1, gy + py * H * .1); g.stroke();
  // blade (wide at the guard, narrow at the tip: it points away from you)
  const tx = hx + dx * L, ty = hy + dy * L;
  const bg = g.createLinearGradient(gx - px * w, gy - py * w, gx + px * w, gy + py * w); bg.addColorStop(0, "#ffffff"); bg.addColorStop(.45, "#cfd7e2"); bg.addColorStop(1, "#6f7987");
  if (glow) { g.shadowColor = "#fff2b0"; g.shadowBlur = H * .06 * glow; }
  g.fillStyle = bg; g.beginPath(); g.moveTo(gx - px * w, gy - py * w); g.lineTo(tx - dx * L * .1 - px * w * .35, ty - dy * L * .1 - py * w * .35); g.lineTo(tx, ty); g.lineTo(tx - dx * L * .1 + px * w * .35, ty - dy * L * .1 + py * w * .35); g.lineTo(gx + px * w, gy + py * w); g.closePath(); g.fill();
  g.shadowBlur = 0; g.strokeStyle = "rgba(30,36,46,.7)"; g.lineWidth = 1.2; g.stroke();
  g.strokeStyle = "rgba(90,100,115,.7)"; g.lineWidth = Math.max(1, w * .18); g.beginPath(); g.moveTo(gx, gy); g.lineTo(tx - dx * L * .2, ty - dy * L * .2); g.stroke();
  g.restore();
  return { x: tx, y: ty };
}
/* one frame of the phone view. mv = this phone's matchView (with res.ra brought up to date) */
function fpFrame(mv, t) {
  if (!FP.on || !FP.fx || !mv) return;
  const cvx = FP.fx, r = cvx.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = Math.max(1, r.width), H = Math.max(1, r.height);
  if (cvx.width !== Math.round(W * dpr) || cvx.height !== Math.round(H * dpr)) { cvx.width = Math.round(W * dpr); cvx.height = Math.round(H * dpr); }
  const g = cvx.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.direction = "ltr";
  const me = mv.me, op = 1 - me, Q = FP.pose;
  FP.col = SIDE_COL[op]; FP.av = mv.av ? mv.av[op] : 0; FP.bot = !!(mv.bot && mv.bot[op]);
  const res = mv.res, e = res ? res.ra : 1e9, anim = !!res && e < ANIM_MS;
  FP.last = { e: Math.round(e), anim, ph: mv.ph, n: res && res.n };
  const kind = res ? res.k : "", iHit = res && kind === "hit" && res.h === me, gotHit = res && kind === "hit" && res.h !== me;
  // reference geometry for my sword
  const hx0 = W * .76, hy0 = H * 1.0, meet = { x: W * .5, y: H * .42 };
  const L = Math.hypot(meet.x - (W * .66), meet.y - hy0);
  const A_G = -.3, A_W = .5, A_CL = Math.atan2(meet.x - W * .66, hy0 - meet.y), A_ST = -1.2;
  let a = A_G + Math.sin(t * .003) * .03, hx = hx0, hy = hy0 + Math.sin(t * .004) * H * .01, glow = 0;
  // opponent pose
  let oa = .45 + Math.sin(t * .0035) * .05, lunge = 0, flash = 0, tr = null;
  Q.ready = mv.ph === "q" && mv.ans && mv.ans[op];
  if (mv.ph === "q" && mv.my >= 0) a = -.05;   // you answered: blade raised, waiting
  if (anim) {
    const kA = ease(e / 300), kB = ease((e - 300) / 180), kD = ease((e - 950) / 550);
    // me
    let mEnd = kind === "clash" ? A_CL : gotHit ? A_CL * .6 : A_ST, mhx = kind === "clash" ? W * .66 : W * .6;
    a = e < 300 ? lerp(A_G, A_W, kA) : lerp(A_W, mEnd, kB); hx = e < 300 ? hx0 + W * .03 * kA : lerp(hx0 + W * .03, mhx, kB);
    if (kind === "clash" && e > 480 && e < 950) { const b = (e - 480) / 470; a = A_CL + .14 * Math.sin(b * Math.PI * 3) * (1 - b); hx = W * .66 + W * .03 * Math.sin(b * Math.PI); glow = 1 - b; }
    if (gotHit && e > 480) { const b = clamp((e - 480) / 400, 0, 1); a = lerp(mEnd, .7, ease(b)); hy = hy0 + H * .22 * Math.sin(Math.min(1, b * 1.3) * Math.PI / 2); hx = lerp(mhx, hx0 + W * .06, ease(b)); }
    if (e >= 950) { a = lerp(a, A_G, kD); hx = lerp(hx, hx0, kD); hy = lerp(hy, hy0, kD); }
    // opponent
    const oEnd = kind === "clash" ? 1.3 : kind === "miss" ? 2.4 : iHit ? 1.0 : 2.3;
    oa = e < 300 ? lerp(.45, -.7, kA) : lerp(-.7, oEnd, kB);
    const lMax = kind === "clash" ? .3 : kind === "miss" ? .12 : gotHit ? .38 : .15;
    lunge = lMax * kA;
    if (kind === "clash" && e > 480 && e < 950) { const b = (e - 480) / 470; oa = 1.3 - .16 * Math.sin(b * Math.PI * 3) * (1 - b); lunge = lMax - .12 * Math.sin(b * Math.PI); }
    if (iHit && e > 480) { const b = clamp((e - 480) / 620, 0, 1); flash = Math.max(0, 1 - b * 1.3) * (Math.floor(e / 90) % 2 ? 1 : .55); lunge = lerp(lMax, -.35, Math.sin(Math.min(1, b * 1.6) * Math.PI / 2)); oa = 1.0 + .5 * Math.sin(b * Math.PI); }
    if (gotHit && e > 480) { const b = clamp((e - 480) / 500, 0, 1); oa = lerp(2.3, 2.6, b); lunge = lMax * (1 - b * .3); }
    if (kind === "miss" && e > 480) { const b = clamp((e - 480) / 400, 0, 1); oa = lerp(2.4, 2.7, b); }
    if (e >= 950) { oa = lerp(oa, .45, kD); lunge = lerp(lunge, 0, kD); }
    if (e > 300 && e < 900 && kind !== "clash") tr = { a0: -.7, a1: oa, al: 1 - clamp((e - 480) / 420, 0, 1) };
    // one-shot effects at the moment of impact (only if this phone saw the swing live)
    if (e >= 480 && !FP.done[res.n]) {
      FP.done[res.n] = 1;
      if (e < 1300) {
        if (kind === "clash") { burst(meet.x, meet.y, ["#fff6c0", "#ffd04a", "#ffffff", "#ff9a2a"], 46); view.shake = .5; }
        else if (iHit) { const c = Q.chest || { x: W / 2, y: H * .45 }; burst(c.x, c.y, ["#ff5a4a", "#ffd04a", "#ffffff"], 40); view.shake = .35; }
        else if (gotHit) { view.shake = 1.3; view.flash = 1.3; view.slash = 1; }
        logEv("fpfx", { kind: kind, me: iHit ? "hit" : gotHit ? "hurt" : kind });
      }
    }
  }
  // end of the duel
  let down = 0, cheer = 0;
  if (mv.ph === "done" && mv.win != null && mv.win !== -1) {
    if (!FP.dAt[mv.id]) FP.dAt[mv.id] = t;
    const b = clamp((t - FP.dAt[mv.id] - 150) / 650, 0, 1);
    if (mv.win === me) down = mv.why === "forfeit" ? 0 : ease(b); else { cheer = ease(b); hy = lerp(hy, hy0 + H * .35, ease(b)); }
  }
  Q.arm = oa; Q.flash = flash; Q.down = down; Q.cheer = cheer; Q.tr = tr;
  if (E && E.duel) E.lunge = lunge * .7;   // the rival stands close: keep the lunge short of the camera
  // shake my layer with the scene
  g.save();
  if (view.shake > 0) g.translate((Math.random() - .5) * view.shake * 10, (Math.random() - .5) * view.shake * 10);
  // my swing trail (whoosh)
  if (anim && e > 300 && e < 900 && (kind === "miss" || iHit)) {
    const al = 1 - clamp((e - 480) / 420, 0, 1), o = [], n = [];
    for (let i = 0; i <= 18; i++) { const k = i / 18, aa = lerp(A_W, a, k), xx = lerp(hx0 + W * .03, hx, k); o.push([xx + Math.sin(aa) * L * .98, hy0 - Math.cos(aa) * L * .98]); n.push([xx + Math.sin(aa) * L * .5, hy0 - Math.cos(aa) * L * .5]); }
    fpRibbon(g, o, n, al, 3);
  }
  fpSword(g, W, H, hx, hy, a, L, glow);
  // clash: a bright star where the blades meet
  if (anim && kind === "clash" && e > 470 && e < 900) {
    const b = (e - 470) / 430, R = H * (.08 + .22 * ease(b * 2)) , al = 1 - b;
    g.save(); g.globalCompositeOperation = "lighter";
    const rg = g.createRadialGradient(meet.x, meet.y, 0, meet.x, meet.y, R); rg.addColorStop(0, `rgba(255,255,235,${al})`); rg.addColorStop(.35, `rgba(255,214,90,${al * .8})`); rg.addColorStop(1, "rgba(255,140,30,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(meet.x, meet.y, R, 0, 7); g.fill();
    g.strokeStyle = `rgba(255,248,210,${al})`; g.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + .3; g.beginPath(); g.moveTo(meet.x + Math.cos(an) * R * .25, meet.y + Math.sin(an) * R * .25); g.lineTo(meet.x + Math.cos(an) * R * 1.15, meet.y + Math.sin(an) * R * 1.15); g.stroke(); }
    g.restore();
  }
  // you got hit: the opponent's cut across the screen + red edges
  if (anim && gotHit && e > 470) {
    const b = clamp((e - 470) / 900, 0, 1);
    g.save(); g.lineCap = "round";
    if (typeof drawScar !== "function") {   // older maze page without the 2.6.1 scar: draw our own cut
    g.strokeStyle = `rgba(255,70,50,${(1 - b) * .9})`; g.lineWidth = H * .035 * (1 - b * .6);
    g.beginPath(); g.moveTo(W * .18, H * .12); g.quadraticCurveTo(W * .5, H * .38, W * .86, H * .9); g.stroke();
    g.strokeStyle = `rgba(255,235,220,${(1 - b) * .9})`; g.lineWidth = H * .01;
    g.beginPath(); g.moveTo(W * .18, H * .12); g.quadraticCurveTo(W * .5, H * .38, W * .86, H * .9); g.stroke();
    }
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, "rgba(200,0,0,0)"); vg.addColorStop(1, `rgba(200,0,0,${.7 * (1 - b)})`);
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.restore();
  }
  g.restore();
  // words: CLASH! / HIT! / MISS! and the lost heart
  if (anim && e > 440 && e < 1500) {
    const b = (e - 440) / 1060, al = b < .8 ? 1 : (1 - b) / .2, sc = 1 + .25 * (1 - ease(b * 4));
    const txt = kind === "clash" ? "CLASH!" : kind === "miss" ? "MISS!" : "HIT!", col = kind === "clash" ? "#ffd04a" : kind === "miss" ? "#d8dee8" : iHit ? "#8fe36a" : "#ffffff";
    g.save(); g.globalAlpha = clamp(al, 0, 1); g.translate(W / 2, H * .17); g.scale(sc, sc);
    g.font = `400 ${Math.round(H * .13)}px Metamorphous,Georgia,serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = H * .02; g.strokeStyle = gotHit ? "#9a0c0c" : "rgba(20,12,4,.9)"; g.strokeText(txt, 0, 0); g.fillStyle = col; g.fillText(txt, 0, 0);
    g.restore();
    if (kind === "hit" && e > 480) {
      const k = clamp((e - 480) / 1000, 0, 1), hd = Q.head || { x: W / 2, y: H * .3 }, p = iHit ? { x: Math.min(W * .88, hd.x + H * .2), y: Math.max(H * .36, hd.y + H * .12) } : { x: W * .2, y: H * .8 };
      g.save(); g.globalAlpha = 1 - k * k; g.font = `800 ${Math.round(H * .11)}px system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      const y = p.y - k * H * .12;
      g.lineWidth = H * .02; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText("-1", p.x, y); g.fillStyle = "#ff4b3e"; g.fillText("-1", p.x, y);
      g.restore();
    }
  }
}
/* ---------- state ---------- */
const D = { open: false, view: "", vkey: "", upd: null, canvases: [], toastT: 0, pop: null };
let H = null;   // host (teacher / projector)
let P = null;   // player (phone)
const REV_MS = 2700;
const TIMERS = { veryeasy: 25, easy: 20, normal: 15, hard: 12, veryhard: 10, nightmare: 8 };
const BOT_ACC = { veryeasy: .55, easy: .6, normal: .62, hard: .65, veryhard: .68, nightmare: .7 };
const BOT_NAME = "Goblin";
const TEAMS = [
  { he: "הכחולים", full: "קבוצה כחולה", col: "#5db2ff" },
  { he: "הכתומים", full: "קבוצה כתומה", col: "#ffa23d" },
  { he: "הירוקים", full: "קבוצה ירוקה", col: "#6fd37a" }
];
const SPLIT_HE = { auto: "אוטומטית", random: "אקראית", manual: "ידנית" };
const MODES = { all: ["כל הכיתה בזוגות", "Everyone in pairs"], ko: ["טורניר פירמידה (נוק-אאוט)", "Knockout pyramid"], arena: ["דו-קרב אחד מול הכיתה", "One duel, the class watches"] };
const WHY = { ko: "נוקאאוט", hp: "לפי לבבות", draw: "תיקו", forfeit: "יצא מהמשחק", kotie: "תיקו, הוכרע לפי תשובות נכונות ומהירות" };
/* 2.7.6: "לפי לבבות" only happens when the question limit (default 7) is over and nobody lost all hearts. Say that clearly. */
function whyHTML(why, R, sd) {
  if (why === "hp") return '<span class="he">נגמרו</span> <span class="en">' + R + '</span> <span class="he">השאלות' + (sd ? " והסיבובים המכריעים" : "") + ' — הוכרע לפי לבבות</span>';
  return '<span class="he">' + (WHY[why] || "") + '</span>';
}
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
    set: { mode: saved.mode === "arena" ? "arena" : saved.mode === "ko" ? "ko" : "all", level: LEVELS[saved.level] ? saved.level : (settings.level || "normal"), hits: [3, 4, 5].includes(saved.hits) ? saved.hits : 3, rounds: [5, 7, 10].includes(saved.rounds) ? saved.rounds : 7, timer: [0, 10, 15, 20, 30].includes(saved.timer) ? saved.timer : 0, teams: [0, 2, 3].includes(saved.teams) ? saved.teams : 0 },
    ph: "lobby", battle: 0, matches: [], played: new Set(), queue: [], deck: [], dp: 0, focus: null,
    dock: LS.get("gm-duel-dock", true) !== false, dirty: true, lastB: 0, results: [], sndAt: 0, tickT: 0, T: null,
    tsplit: "auto", tpts: [0, 0, 0]
  };
  D.tsel = 0;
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
  const ok = H.status === "peer" || H.status === "relay" || H.status === "ntfy";
  return ok ? `${ico("check", 16, 3, "#8fbf63")}<span class="he">החדר פתוח</span>` : `${ico("clock", 16, 2.6)}<span class="he">פותחים את החדר…</span>`;
}
/* ---- 2.7.0 teams ---- */
function teamsOn() { return !!(H && !H.solo && H.set && H.set.teams > 0); }
function teamCount() { return teamsOn() ? H.set.teams : 0; }
function teamSizes() {
  const n = teamCount(), z = new Array(n).fill(0);
  if (H) H.players.forEach(p => { if (p.team >= 0 && p.team < n) z[p.team]++; });
  return z;
}
function teamSmallest() { const z = teamSizes(); let b = 0; z.forEach((c, i) => { if (c < z[b]) b = i; }); return b; }
function teamAuto() {            // balanced, in order of joining: 1,2,3,1,2,3...
  const n = teamCount(); if (!n) return;
  [...H.players.values()].sort((a, b) => a.pid - b.pid).forEach((p, i) => { p.team = i % n; });
  H.tsplit = "auto";
}
function teamRandom() {          // balanced, shuffled; the team that gets the extra player is random too
  const n = teamCount(); if (!n) return;
  const off = Math.floor(Math.random() * n);
  shuf([...H.players.values()]).forEach((p, i) => { p.team = (i + off) % n; });
  H.tsplit = "random";
}
function teamsApply() {          // after the number of teams changed
  if (teamsOn()) teamAuto(); else H.players.forEach(p => { p.team = -1; });
  D.tsel = 0; H.dirty = true; hostSendAll(); hostRefresh();
}
function teamMove(pid, t) {
  const p = [...H.players.values()].find(x => x.pid === pid);
  if (!p || !(t >= 0 && t < teamCount()) || p.team === t) return;
  p.team = t; H.tsplit = "manual"; H.dirty = true; logEv("team", { name: p.name, team: t });
  hostSendAll(); refreshTeams(true);
}
function teamCheck() {           // "" = fine; otherwise a clear message for the teacher
  if (!teamsOn()) return "";
  const n = teamCount(), on = new Array(n).fill(0);
  H.players.forEach(p => { if (p.on && p.team >= 0 && p.team < n) on[p.team]++; });
  const empty = on.map((c, i) => c ? -1 : i).filter(i => i >= 0);
  if (!empty.length) return "";
  const nm = empty.map(i => "בקבוצה " + TEAMS[i].full.replace("קבוצה ", ""));
  return nm.length === 1 ? `אי אפשר להתחיל: ${nm[0]} אין שחקנים מחוברים. העבירו אליה שחקן.` : `אי אפשר להתחיל: ${nm.join(" וב")} אין שחקנים מחוברים. העבירו אליהן שחקנים.`;
}
function teamPairs(ps) {         // every duel is between two different teams
  const n = teamCount(), lists = [];
  for (let i = 0; i < n; i++) lists.push(shuf(ps.filter(p => p.team === i)).sort((a, b) => (b.w + b.d * .5) - (a.w + a.d * .5)));
  const pairs = [];
  for (;;) {
    const live = lists.map((l, i) => i).filter(i => lists[i].length).sort((a, b) => lists[b].length - lists[a].length);
    if (live.length < 2) break;
    const A = lists[live[0]], B = lists[live[1]], a = A.shift();
    let j = B.findIndex(b => !H.played.has([a.cid, b.cid].sort().join("|"))); if (j < 0) j = 0;
    pairs.push([a, B.splice(j, 1)[0]]);
  }
  return { pairs, rest: [].concat(...lists) };
}
function fmtPts(x) { return Number.isInteger(x) ? String(x) : x.toFixed(1); }
function teamBoard() {
  const n = teamCount(), z = teamSizes();
  const rows = []; for (let i = 0; i < n; i++) rows.push({ i, pts: H.tpts[i] || 0, size: z[i] });
  return rows.sort((a, b) => b.pts - a.pts || a.i - b.i);
}
function teamChipHTML(i) { const T = TEAMS[i]; return T ? `<span class="dl-tchip t${i}"><b>${i + 1}</b><span class="he">${T.full}</span></span>` : ""; }
function teamTableHTML(rows, meTeam) {   // rows: [{i, pts, size}]
  const top = rows.length && rows[0].pts;
  return `<div class="dl-board dl-tteams">${rows.map((r, k) => `<div class="dl-br dl-tr t${r.i}${r.i === meTeam ? " me" : ""}"><span class="r">${k === 0 && top > 0 ? ico("crown", 22, 2.4, "#ffd04a") : k + 1}</span><span class="n he"><i class="dl-td t${r.i}"></i>${TEAMS[r.i].full}<span class="muted"> · <span class="en">${r.size}</span> שחקנים</span></span><span class="w"><b class="en">${fmtPts(r.pts)}</b> <span class="he">נקודות</span></span></div>`).join("")}</div>`;
}
function teamBarInner() {
  if (!teamsOn()) return "";
  return teamBoard().map(r => `<span class="dl-tpill t${r.i}"><i class="dl-td t${r.i}"></i><span class="he">${TEAMS[r.i].he}</span> <b class="en">${fmtPts(r.pts)}</b></span>`).join("");
}
function teamBarHTML() { return teamsOn() ? `<div class="dl-tbarx" id="dlTeamBar">${teamBarInner()}</div>` : ""; }
function teamBarUpd(main) { const b = qs("#dlTeamBar", main); if (b) { const h = teamBarInner(); if (b._h !== h) { b._h = h; b.innerHTML = h; } } }
function hostRecv(m, cid) {
  if (!H || !m) return;
  if (m.t === "_drop") { const p = H.players.get(cid); if (p) { p.on = false; p.away = true; H.dirty = true; } return; }
  if (m.t === "hello") {
    if (H.banned.has(cid)) { H.net.send(cid, { t: "kick" }); return; }
    let p = H.players.get(cid);
    if (!p) {
      let name = cleanName(m.name) || "Player";
      const used = new Set([...H.players.values()].map(x => x.name.toLowerCase()));
      if (used.has(name.toLowerCase())) { let i = 2; while (used.has((name + " " + i).toLowerCase())) i++; name = name + " " + i; }
      p = { pid: H.nextPid++, cid, name, on: true, joined: Date.now(), w: 0, d: 0, l: 0, dealt: 0, late: H.ph !== "lobby", seenAt: Date.now(), away: !!m.away, col: AVATAR_COLS[(H.nextPid - 2) % AVATAR_COLS.length], avatar: 0, team: -1 };
      H.players.set(cid, p);
      if (teamsOn()) p.team = teamSmallest();   // new players join the smallest team; the teacher can move them
      if (H.set.mode === "arena" && !H.queue.includes(cid)) H.queue.push(cid);
      if (!H.solo) SND.join(); logEv("join", { name, late: p.late });
      if (H.ph !== "lobby") toast(name + " · " + "הצטרף/ה");
    }
    p.on = true;
    if (avNorm(m.avatar)) setAvatar(p, m.avatar);
    const L = H.net && H.net.links[cid]; p.via = L ? L.via : "";
    H.net.send(cid, { t: "welcome", pid: p.pid, name: p.name });
    H.net.send(cid, stFor(p));
    H.dirty = true; hostRefresh();
    return;
  }
  const p = H.players.get(cid); if (!p) return;
  p.on = true;
  p.seenAt = Date.now();
  if (m.t === "ans") hostAnswer(p, m);
  else if (m.t === "away") { const v = !!m.v; if (!!p.away !== v) { p.away = v; H.dirty = true; hostRefresh(); logEv("away", { name: p.name, v }); } }
  else if (m.t === "avatar") { setAvatar(p, m.avatar); H.dirty = true; hostRefresh(); }
  else if (m.t === "bye") hostRemove(cid, "left");
}
function hostAnswer(p, m) {
  const mt = H.matches.find(x => x.id === m.m);
  if (!mt || mt.ph !== "q" || mt.rn !== m.rn) return;
  const i = mt.s.findIndex(x => x.cid === p.cid); if (i < 0) return;
  const S = mt.s[i]; if (S.pick >= 0) return;
  // 2.7.6 speed pressure: after the deadline (+ a small network grace) the answer is too late
  if (now() > qEnd(mt) + LATE_GRACE) { hostResolve(mt); return; }
  const a = Math.floor(Number(m.a)); if (!(a >= 0 && a < mt.q.choices.length)) return;
  S.pick = a; S.ms = Math.round(now() - mt.t0);
  logEv("ans", { m: mt.id, side: i, a, ok: a === mt.q.correct });
  H.dirty = true;
  pressCheck(mt);
  // 2.6.4: vs the computer there is nothing to wait for. If the computer has not answered yet (its timer is still running),
  // it answers now, just after you, and the round is shown at once. If it already answered first, that stays as it was.
  if (H.solo) mt.s.forEach(x => { if (x.bot && x.pick < 0) botPick(mt, x, S.ms + 150 + Math.floor(Math.random() * 450)); });
  if (mt.s.every(x => x.pick >= 0)) { hostResolve(mt); if (H.solo) { H.dirty = false; H.lastB = now(); hostSendAll(); } }
}
function nextQ() {
  if (H.dp >= H.deck.length) { try { if (typeof refreshBank === "function") refreshBank(); } catch (e) {} H.deck = buildDeck(H.set.level); H.dp = 0; }
  return H.deck[H.dp++];
}
/* 2.7.6 speed pressure: when one side has answered and the other has not, the other side gets at most 1 second. */
const PRESS_MS = 1000, LATE_GRACE = 250;
function qEnd(m) { return m.pressEnd != null ? Math.min(m.t0 + m.dur, m.pressEnd) : m.t0 + m.dur; }
function pressCheck(m) {
  if (m.ph !== "q" || m.pressEnd != null) return;
  const a0 = m.s[0].pick >= 0, a1 = m.s[1].pick >= 0;
  if (a0 === a1) return;
  const first = a0 ? 0 : 1;
  m.pressAt = m.t0 + m.s[first].ms; m.pressEnd = m.pressAt + PRESS_MS; m.pressBy = first;
  logEv("press", { m: m.id, by: first });
}
function roundMs() { return Math.round((H.set.timer || TIMERS[H.set.level] || 15) * 1000 * (H.set.tmul || 1)); }
/* the room keeps one 'avatar' (1-8) per player; missing = 0 -> everyone draws the default character */
function setAvatar(p, v) { v = avNorm(v); if (!v) return; p.avatar = v; H.matches.forEach(m => m.s.forEach(x => { if (x.cid === p.cid) x.avatar = v; })); logEv("avatar", { name: p.name, avatar: v }); }
function mkSide(p) { return p ? { cid: p.cid, name: p.name, hp: H.set.hits, pick: -1, ms: 0, avatar: p.avatar || 0, team: teamsOn() && p.team >= 0 ? p.team : -1 } : (H.npc ? { cid: null, bot: true, npc: true, name: H.npc.name, avatar: H.npc.avatar, acc: H.npc.acc, tw: H.npc.tw, hp: H.set.hits, pick: -1, ms: 0 } : { cid: null, bot: true, name: BOT_NAME, hp: H.set.hits, pick: -1, ms: 0 }); }
function mkMatch(a, b) { const m = { id: H.mid++, s: [mkSide(a), mkSide(b)], r: 0, sd: 0, rn: 0, ph: "q", q: null, t0: 0, dur: 0, res: null, win: null, why: "", revAt: 0 }; m.xt = !!(teamsOn() && a && b && a.team >= 0 && b.team >= 0 && a.team !== b.team); startRound(m); return m; }
function startRound(m) {
  m.q = nextQ(); m.ph = "q"; m.t0 = now(); m.dur = roundMs();
  m.pressEnd = null; m.pressAt = 0; m.pressBy = -1;
  m.s.forEach(x => { x.pick = -1; x.ms = 0; if (x.bot) x.botAt = m.t0 + m.dur * (x.tw ? x.tw[0] + Math.random() * (x.tw[1] - x.tw[0]) : .3 + Math.random() * .45); });
  H.dirty = true;
}
function hostResolve(m) {
  const c = m.q.correct, ok = m.s.map(x => x.pick === c);
  let k = "miss", h = -1;
  if (ok[0] && ok[1]) k = "clash";
  else if (ok[0] || ok[1]) { k = "hit"; h = ok[0] ? 0 : 1; m.s[1 - h].hp = Math.max(0, m.s[1 - h].hp - 1); const hp = H.players.get(m.s[h].cid); if (hp) hp.dealt++; }
  let f = -1; if (ok[0] && ok[1] && Math.abs(m.s[0].ms - m.s[1].ms) > 150) f = m.s[0].ms < m.s[1].ms ? 0 : 1;
  m.rn++; m.s.forEach((x, i) => { if (ok[i]) x.right = (x.right || 0) + 1; if (x.pick >= 0) x.tot = (x.tot || 0) + x.ms; });
  m.res = { n: m.id * 1000 + m.rn, k, h, c, pk: [m.s[0].pick, m.s[1].pick], f, ok, late: m.s.map(x => x.pick < 0), press: m.pressEnd != null };
  m.ph = "rev"; m.revAt = now(); H.dirty = true;
  logEv("res", { m: m.id, k, h, hp: [m.s[0].hp, m.s[1].hp] });
  // sound on the projector for what it shows
  const visible = H.focus === m.id || H.matches.length === 1 || (H.focus == null && H.matches.length <= 4);
  if (visible && !H.solo && now() - H.sndAt > 160) { H.sndAt = now(); SND[k](); }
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
  if (m.xt && H.tpts) { if (w === -1) m.s.forEach(x => { if (x.team >= 0) H.tpts[x.team] += .5; }); else if (m.s[w].team >= 0) H.tpts[m.s[w].team] += 1; }
  if (m.s[0].cid && m.s[1].cid) H.played.add([m.s[0].cid, m.s[1].cid].sort().join("|"));
  H.results.push({ b: H.battle, names: [m.s[0].name, m.s[1].name], w, why });
  if (H.set.mode === "arena" && m.s[0].cid && m.s[1].cid) {
    const a = m.s[0].cid, b = m.s[1].cid, rest = H.queue.filter(c => c !== a && c !== b);
    if (w === 0) H.queue = [a].concat(rest, H.players.has(b) ? [b] : []);
    else if (w === 1) H.queue = [b].concat(rest, H.players.has(a) ? [a] : []);
    else H.queue = rest.concat([a, b].filter(c => H.players.has(c)));
  }
  if (koOn() && H.T) koMatchDone(m);
  logEv("end", { m: m.id, w, why });
  const visible = H.focus === m.id || H.matches.length === 1;
  if (visible && !H.solo && why !== "forfeit") setTimeout(() => SND.win(), 300);
}
function botPick(m, x, ms) { const c = m.q.correct, n = m.q.choices.length; x.pick = Math.random() < (x.acc != null ? x.acc : (BOT_ACC[H.set.level] || .6)) ? c : (c + 1 + Math.floor(Math.random() * (n - 1))) % n; x.ms = ms; }
function hostTick() {
  if (!H) return;
  const t = now();
  awayTick();
  koTick(t);
  H.matches.forEach(m => {
    if (m.ph === "q") {
      m.s.forEach(x => { if (x.bot && x.pick < 0 && t >= x.botAt) { botPick(m, x, Math.round(t - m.t0)); H.dirty = true; } });
      pressCheck(m);
      if (m.s.every(x => x.pick >= 0) || t >= qEnd(m)) hostResolve(m);
    } else if (m.ph === "rev" && t - m.revAt >= REV_MS) hostAdvance(m);
  });
  if (H.ph === "battle" && !koOn() && H.matches.length && H.matches.every(m => m.ph === "done") && t - Math.max(...H.matches.map(m => m.doneAt || 0)) > 2500) {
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
    id: m.id, rn: m.rn, r: m.r, R: H.set.rounds, sd: m.sd, ph: m.ph, left: m.ph === "q" ? Math.max(0, Math.round(qEnd(m) - t)) : 0, dur: m.dur,
    press: m.ph === "q" && m.pressEnd != null, pressBy: m.pressEnd != null ? m.pressBy : -1, away: m.s.map(x => sideAway(x)),
    me: side, tm: m.s.map(x => x.team >= 0 ? x.team : -1), names: m.s.map(x => x.name), av: m.s.map(x => x.avatar || 0), bot: m.s.map(x => !!x.bot), hp: m.s.map(x => x.hp), max: H.set.hits, ans: m.s.map(x => x.pick >= 0), my: side >= 0 ? m.s[side].pick : -1,
    q: { p: m.q.prompt, c: m.q.choices, tp: m.q.topic },
    res: (m.ph === "rev" || m.ph === "done") && m.res ? Object.assign({ ra: Math.round(t - m.revAt) }, m.res) : null,
    win: m.win, why: m.why
  };
}
function stFor(p) {
  const B = board(), rank = B.indexOf(p) + 1;
  const o = { t: "st", ph: H.ph, code: H.code, bn: H.battle, mode: H.set.mode, n: H.players.size, me: { pid: p.pid, name: p.name, w: p.w, d: p.d, l: p.l, col: p.col, avatar: p.avatar || 0 }, rank, board: B.slice(0, 5).map(x => [x.name, x.w, x.d, x.l, x.pid, teamsOn() ? x.team : -1, isAwayP(x) ? 1 : 0]) };
  if (teamsOn()) {
    const nn = teamCount(), sz = teamSizes();
    o.tm = { n: nn, me: p.team, sizes: sz, pts: H.tpts.slice(0, nn), mates: H.ph === "lobby" ? [...H.players.values()].filter(x => x.team === p.team && x !== p).map(x => x.name).slice(0, 12) : [] };
  }
  o.aw = [...H.players.values()].filter(x => isAwayP(x)).map(x => x.name);
  if (koOn() && H.T) o.ko = koInfo(p);
  if (H.ph === "battle") {
    const mm = matchOf(p.cid);
    if (mm) o.m = matchView(mm[0], mm[1]);
    else { const f = featured(); if (f) o.watch = matchView(f, -1); }
    if (o.ko) {
      const live = H.matches.filter(m => !mm || m !== mm[0]);
      o.watches = live.map(m => matchView(m, -1));
      if (!mm && o.watches.length) o.watch = o.watches.find(w => w.ph !== "done") || o.watches[0];
    }
    if (H.set.mode === "arena") o.line = H.queue.indexOf(p.cid) + 1;
  }
  if (o.ko && (H.ph === "between" || H.ph === "final")) { o.watches = H.matches.map(m => matchView(m, -1)); }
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

/* ================= 2.7.6: away / minimized players ================= */
const AWAY_MS = 9000;
function isAwayP(p) { return !!p && (!p.on || !!p.away || (p.seenAt && Date.now() - p.seenAt > AWAY_MS)); }
function sideAway(x) { if (!x || !x.cid || !H) return false; return isAwayP(H.players.get(x.cid)); }
function awayTick() {
  if (!H) return;
  let ch = false;
  H.players.forEach(p => { const a = isAwayP(p); if (p._aw !== a) { p._aw = a; ch = true; } });
  if (ch) { H.dirty = true; hostRefresh(); }
}
function awayOf(cid) { return isAwayP(H && H.players.get(cid)); }
function nmSpan(name, away, cls) { return '<span class="en' + (cls ? " " + cls : "") + (away ? " dl-away" : "") + '">' + esc(name) + '</span>' + (away ? '<i class="dl-awaydot" aria-hidden="true"></i>' : ""); }
function cidAwayByName(name) { if (!H) return false; for (const p of H.players.values()) if (p.name === name) return isAwayP(p); return false; }

/* ================= 2.7.6: knockout pyramid tournament ================= */
const KO_NEXT_MS = 8000;
function koOn() { return !!(H && !H.solo && H.set.mode === "ko"); }
function koStageName(n, idx) { return n <= 2 ? "גמר" : n <= 4 ? "חצי גמר" : n <= 8 ? "רבע גמר" : "שלב " + idx; }
function koAlive() { return H.T ? H.T.alive.filter(c => H.players.has(c)) : []; }
function koName(cid) { const p = H.players.get(cid); return p ? p.name : (H.T && H.T.names[cid]) || "?"; }
function koAv(cid) { const p = H.players.get(cid); return p ? p.avatar || 0 : (H.T && H.T.avs[cid]) || 0; }
function koBegin(ps) {
  H.T = { stage: 0, stages: [], alive: ps.map(p => p.cid), out: [], champ: null, byeHad: new Set(), nextAt: 0, names: {}, avs: {}, startN: ps.length };
  ps.forEach(p => { H.T.names[p.cid] = p.name; H.T.avs[p.cid] = p.avatar || 0; });
  koStartStage();
}
function koStartStage() {
  const T = H.T, alive = koAlive();
  T.stage++;
  const list = shuf(alive.map(c => H.players.get(c))).sort((a, b) => (b.w) - (a.w));
  let bye = null;
  if (list.length % 2) {
    let k = -1; for (let i = list.length - 1; i >= 0; i--) if (!T.byeHad.has(list[i].cid)) { k = i; break; }
    if (k < 0) k = list.length - 1;
    bye = list.splice(k, 1)[0]; T.byeHad.add(bye.cid);
  }
  const st = { name: koStageName(alive.length, T.stage), n: alive.length, pairs: [], bye: bye ? bye.cid : null, mids: [] };
  H.battle++; H.matches = []; H.focus = null;
  while (list.length > 1) { const a = list.shift(), b = list.shift(); const m = mkMatch(a, b); m.ko = T.stage; H.matches.push(m); st.mids.push(m.id); st.pairs.push([a.cid, b.cid, null]); }
  T.stages.push(st); T.nextAt = 0;
  H.ph = "battle"; H.dirty = true; music("fight"); SND.round();
  logEv("kostage", { stage: T.stage, name: st.name, n: alive.length, bye: st.bye });
  render();
}
function koTieBreak(m) {
  const r = [m.s[0].right || 0, m.s[1].right || 0];
  if (r[0] !== r[1]) return r[0] > r[1] ? 0 : 1;
  const t = [0, 1].map(i => m.s[i].tot || 0);
  if (t[0] !== t[1]) return t[0] < t[1] ? 0 : 1;
  return Math.random() < .5 ? 0 : 1;
}
function koMatchDone(m) {
  if (!koOn() || !H.T || m.ko !== H.T.stage || m.koDone) return;
  m.koDone = true;
  let w = m.win;
  if (w === -1) { w = koTieBreak(m); m.win = w; m.why = "kotie"; }
  const st = H.T.stages[H.T.stage - 1];
  const loseC = m.s[1 - w].cid;
  st.pairs.forEach(pr => { if (pr[0] === m.s[0].cid && pr[1] === m.s[1].cid) pr[2] = w; });
  if (loseC) { H.T.alive = H.T.alive.filter(c => c !== loseC); H.T.out.push({ cid: loseC, stage: H.T.stage, name: st.name, by: m.s[w].cid }); }
  H.dirty = true;
}
function koStageOver() {
  const T = H.T; if (!T || H.ph !== "battle") return;
  if (!H.matches.every(m => m.ph === "done")) return;
  H.matches.forEach(m => koMatchDone(m));
  const alive = koAlive();
  if (alive.length <= 1) {
    T.champ = alive[0] || null;
    H.ph = "final"; H.dirty = true; music("victory"); logEv("kochamp", { champ: T.champ }); render(); return;
  }
  H.ph = "between"; T.nextAt = now() + KO_NEXT_MS; H.dirty = true; music("victory"); render();
}
function koTick(t) {
  if (!koOn() || !H.T) return;
  if (H.ph === "battle" && H.matches.every(m => m.ph === "done") && t - Math.max(0, ...H.matches.map(m => m.doneAt || 0)) > 2500) koStageOver();
  if (H.ph === "between" && H.T.nextAt && t >= H.T.nextAt) { H.T.nextAt = 0; koStartStage(); }
}
function koInfo(p) {
  const T = H.T; if (!T) return null;
  const st = T.stages[T.stage - 1] || { name: "", bye: null, pairs: [] };
  const o = { stage: T.stage, name: st.name, bye: st.bye === p.cid && H.ph !== "final", champ: T.champ, done: H.ph === "final", alive: koAlive().length };
  o.out = !T.alive.includes(p.cid);
  if (H.ph === "between" && T.nextAt) o.next = Math.max(0, Math.ceil((T.nextAt - now()) / 1000));
  if (H.ph === "final") o.pod = koPodium().map(x => x.map(c => [koName(c), koAv(c), c === p.cid]));
  o.nextName = koStageName(koAlive().length, T.stage + 1);
  return o;
}
function koPodium() {
  const T = H.T; if (!T) return [[], [], []];
  const champ = T.champ, fin = T.stages[T.stages.length - 1];
  let second = [];
  if (fin) fin.pairs.forEach(pr => { if (pr[2] != null) { const l = pr[1 - pr[2]]; if (l !== champ) second.push(l); } });
  if (!second.length) second = T.out.slice(-1).map(x => x.cid).filter(c => c !== champ);
  const semiStage = T.stages.length - 1;
  const semi = T.out.filter(x => x.stage === semiStage && !second.includes(x.cid)).map(x => x.cid);
  return [[champ].filter(Boolean), second, semi];
}
function koBracketHTML(compact) {
  const T = H.T; if (!T) return "";
  const cell = (cid, cls) => cid ? '<span class="kb-p ' + (cls || "") + (awayOf(cid) ? " dl-away" : "") + '">' + esc(koName(cid)) + '</span>' : '<span class="kb-p none">—</span>';
  return '<div class="dl-kb' + (compact ? " compact" : "") + '">' + T.stages.map((st, si) => '<div class="kb-col"><div class="kb-h he">' + esc(st.name) + '</div>' + st.pairs.map(pr => {
      const w = pr[2];
      return '<div class="kb-m">' + cell(pr[0], w == null ? "" : w === 0 ? "win" : "out") + '<span class="kb-v">נגד</span>' + cell(pr[1], w == null ? "" : w === 1 ? "win" : "out") + '</div>';
    }).join("") + (st.bye ? '<div class="kb-m bye">' + cell(st.bye, si < T.stages.length - 1 || H.ph === "final" ? "win" : "") + '<span class="kb-by he">עולה אוטומטית לשלב הבא</span></div>' : "") + '</div>').join("") + (H.ph === "final" && T.champ ? '<div class="kb-col"><div class="kb-h he">אלוף</div><div class="kb-m">' + cell(T.champ, "win") + '</div></div>' : "") + '</div>';
}
function koHeadUpd(main) {
  const el = qs("#dlKoWrap", main); if (!el) return;
  const h = koHeadHTML(); if (el._h !== h) { el._h = h; el.innerHTML = h; }
}
function koHeadHTML() {
  if (!koOn() || !H.T) return "";
  const st = H.T.stages[H.T.stage - 1];
  return '<div id="dlKoWrapInner"><div class="dl-kohead"><span class="he dl-kostage">' + esc(st ? st.name : "") + '</span><span class="he muted">נשארו <b class="en">' + koAlive().length + '</b></span></div>' + koBracketHTML(true) + '</div>';
}
function hostStartBattle() {
  const ps = [...H.players.values()].filter(p => p.on);
  if (ps.length < 2) { toast("צריך לפחות 2 שחקנים"); return; }
  if (teamsOn()) { const tc = teamCheck(); if (tc) { toast(tc); return; } ps.forEach(p => { if (!(p.team >= 0 && p.team < teamCount())) p.team = teamSmallest(); }); }
  if (!H.deck.length || H.deckLevel !== H.set.level) { H.deck = buildDeck(H.set.level); H.dp = 0; H.deckLevel = H.set.level; }
  if (H.deck.length < 4) { toast("אין מספיק שאלות. בחרו עוד נושאים בתפריט"); return; }
  LS.set("gm-duel-set", H.set);
  if (H.set.mode === "ko") {
    if (H.T && H.ph === "between") { koStartStage(); return; }
    if (H.T && H.ph !== "lobby") return;
    H.T = null;
    koBegin(ps); return;
  }
  H.battle++; H.matches = []; H.focus = null;
  ps.forEach(p => { p.late = false; });
  if (H.set.mode === "arena") {
    H.queue = H.queue.filter(c => H.players.has(c) && H.players.get(c).on);
    ps.forEach(p => { if (!H.queue.includes(p.cid)) H.queue.push(p.cid); });
    const king = H.players.get(H.queue[0]); let ci = 1;
    if (teamsOn()) { const k = H.queue.findIndex((c, i) => i > 0 && H.players.get(c) && H.players.get(c).team !== king.team); if (k > 0) ci = k; }
    H.matches = [mkMatch(king, H.players.get(H.queue[ci]))];
  } else if (teamsOn()) {
    const { pairs, rest } = teamPairs(ps);
    pairs.forEach(([a, b]) => H.matches.push(mkMatch(a, b)));
    rest.forEach(x => H.matches.push(mkMatch(x, null)));   // a player with no rival on another team practises against the goblin (not counted for the teams)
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
  if (H.T) { H.T.names[cid] = p.name; H.T.avs[cid] = p.avatar || 0; }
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
  H.played.clear(); H.results = []; H.matches = []; H.battle = 0; H.tpts = [0, 0, 0]; H.ph = "lobby"; H.focus = null; H.T = null; H.dirty = true; music("menu"); render();
}
function hostRefresh() { if (D.upd) D.upd(true); }

/* ================= PLAYER ================= */
function playerJoin(code, name, avatar) {
  const key = "gm-duel-cid-" + code;
  let cid = LS.get(key, "");
  if (!cid) { cid = "d" + Math.random().toString(36).slice(2, 10); LS.set(key, cid); }
  LS.set("gm-duel-name", name);
  P = { code, cid, name, avatar: avNorm(avatar), net: null, pid: 0, st: null, recvAt: 0, seen: {}, ticked: {}, status: "", helloT: 0, rc: 0, via: "" };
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
    else if (k === "noconn") { if (!P.pid) { P.noconn = 1; connMsg(); } }
    else if (k === "online") { P.noconn = 0; connMsg(); }
    else if (k === "lost") reconnectSoon();
  });
}
function connMsg() { const el = qs("#dlConnMsg"); if (el) el.style.display = P && P.noconn && !P.pid ? "" : "none"; }
function sendHello() { if (P && P.net) P.net.send({ t: "hello", name: P.name, avatar: P.avatar || 0, away: !!document.hidden }); }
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
  r.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest(".dl-tp"); if (!c || !H) return; D.drag = +c.dataset.pid; D.tsel = 0; try { e.dataTransfer.setData("text/plain", String(D.drag)); e.dataTransfer.effectAllowed = "move"; } catch (x) {} c.classList.add("dragging"); });
  r.addEventListener("dragover", e => { const c = e.target.closest && e.target.closest(".dl-tcol"); if (c && D.drag) { e.preventDefault(); try { e.dataTransfer.dropEffect = "move"; } catch (x) {} qsa(".dl-tcol.over", r).forEach(x => { if (x !== c) x.classList.remove("over"); }); c.classList.add("over"); } });
  r.addEventListener("drop", e => { const c = e.target.closest && e.target.closest(".dl-tcol"); if (c && D.drag && H) { e.preventDefault(); const pid = D.drag; D.drag = 0; qsa(".dl-tcol.over", r).forEach(x => x.classList.remove("over")); teamMove(pid, +c.dataset.team); } });
  r.addEventListener("dragend", () => { D.drag = 0; qsa(".dl-tcol.over,.dl-tp.dragging", r).forEach(x => x.classList.remove("over", "dragging")); });
  r.addEventListener("submit", e => { e.preventDefault(); if (e.target.id === "dlJoinF") joinSubmit(); });
  r.addEventListener("input", e => { if (e.target.id === "dlCode") { const v = e.target.value.replace(/\D/g, "").slice(0, 6); if (v !== e.target.value) e.target.value = v; try { sessionStorage.setItem("gm-duel-code-draft", v); } catch (x) {} } if (e.target.id === "dlName") try { sessionStorage.setItem("gm-duel-name-draft", e.target.value); } catch (x) {} });
  return r;
}
function toolsRefresh() {
  const m = qs("#dlMusic"), s = qs("#dlSfx"), x = qs("#dlExit"); if (!m) return;
  m.innerHTML = ico(MUSIC_ON ? "music" : "musicoff", 24); m.classList.toggle("off", !MUSIC_ON); m.setAttribute("aria-pressed", String(MUSIC_ON)); m.setAttribute("aria-label", "מוזיקה"); m.title = "מוזיקה (רק במכשיר הזה)";
  s.innerHTML = ico(SFX_ON ? "vol" : "volx", 24); s.classList.toggle("off", !SFX_ON); s.setAttribute("aria-pressed", String(SFX_ON)); s.setAttribute("aria-label", "צלילים"); s.title = "צלילים (רק במכשיר הזה)";
  const inRoom = !!(H || P), solo = !!(H && H.solo);
  x.innerHTML = ico(inRoom ? "logout" : "back", 24) + `<span class="lbl he">${solo ? "יציאה" : H ? "יציאה מהחדר" : P ? "יציאה" : "חזרה למבוך"}</span>`;
  x.setAttribute("aria-label", solo ? "יציאה מהדו-קרב" : H ? "יציאה מהחדר" : P ? "יציאה מהמשחק" : "חזרה למבוך");
}
function openDuel() {
  root().hidden = false; D.open = true; document.body.classList.add("duel-open");
  applyMix(); toolsRefresh();
  if (!D.raf) D.raf = requestAnimationFrame(frame);
}
function closeDuel() {
  closePop(); closeLB(); closeConf();
  soloStop();
  if (H) hostClose();
  if (P) playerLeave();
  fpUnmount(); D.fp = null; D.picking = false;
  const r = document.getElementById("duel"); if (r) r.hidden = true;
  D.open = false; D.vkey = ""; D.view = ""; D.canvases = []; D.upd = null; D.tick = null;
  document.body.classList.remove("duel-open");
  try { const u = new URL(location.href); if (u.searchParams.has("duel")) { u.searchParams.delete("duel"); history.replaceState(null, "", location.pathname + u.search); } } catch (e) {}
  MUSIC_KIND = ""; MUSIC_PENDING = "";
  try { if (typeof AU !== "undefined" && AU.ctx) { AU.battle = false; setMusic("menu"); } } catch (e) {}
}
function show(view, arg) { D.view = view; D.arg = arg; D.vkey = ""; if (!D.open) openDuel(); render(); }
function koSpec(st) { return !!(st && st.ko && st.ko.out && (!st.m || st.m.ph === "done") && st.watches && st.watches.length); }
function specWatch(st) {
  if (!st) return null;
  if (st.ko && st.watches && st.watches.length && (!st.m || st.m.ph === "done")) {
    let w = st.watches.find(x => x.id === P.watchId);
    if (!w || (w.ph === "done" && st.watches.some(x => x.ph !== "done"))) w = st.watches.find(x => x.ph !== "done") || w || st.watches[0];
    return w;
  }
  return st.watch || null;
}
function koHeadPhone(main, st) {
  const el = qs("#dlKoHead", main); if (!el) return;
  const k = st.ko;
  if (!k) { el.hidden = true; return; }
  el.hidden = false;
  const tag = k.out ? "הודחת — צופה בקרבות" : k.bye ? "עלית אוטומטית לשלב הבא" : "טורניר פירמידה";
  const h = '<span class="he dl-kostage">' + esc(k.name) + '</span><span class="he dl-kotag' + (k.out ? " out" : "") + '">' + tag + '</span>';
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
}
function koPhoneBoardHTML(st) {
  const k = st.ko;
  if (st.ph === "final" && k.pod) {
    const champ = k.pod[0] && k.pod[0][0];
    return `<div class="dl-phone dl-center"><div class="dl-card"><h2 class="he">אלוף הטורניר</h2>${champ && champ[2] ? `<p class="he dl-big">ניצחת! מקום 1</p>` : ""}${koPodiumHTML(k.pod, true)}<p class="muted he">מחכים שהמורה יתחיל טורניר חדש באותו חדר.</p></div></div>`;
  }
  const title = k.out ? "הודחת — צופה בקרבות" : "עלית לשלב הבא!";
  return `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-kostage he">${esc(k.name)} · סוף השלב</div><div class="dl-big he ${k.out ? "bad" : "good"}">${title}</div><p class="he">השלב הבא: <b>${esc(k.nextName || "")}</b>${k.next != null ? ` · <span class="muted">מתחיל בעוד</span> <b class="en">${k.next}</b>` : ""}</p><p class="muted he">נשארו <b class="en">${k.alive}</b> שחקנים</p></div></div>`;
}
function curView() {
  if (H && H.solo) return H.ph === "battle" ? (P && P.st && P.st.m ? "pfight" : "solgo") : H.ph === "lobby" ? "solgo" : "solend";
  if (H) return H.ph === "lobby" ? "lobby" : H.ph === "battle" ? (H.focus != null || H.matches.length === 1 ? "focus" : "grid") : H.ph;
  if (P) { const st = P.st; if (D.picking && st && !st.m) return "ppick"; if (!st) return "pconn"; if (st.ph === "lobby") return "pwait"; if (st.ph === "battle") { if (koSpec(st)) return "pwatch"; return st.m ? "pfight" : "pwatch"; } return "pboard"; }
  return D.view || "menu";
}
function render() {
  if (!D.open) return;
  const v = curView();
  let key = v;
  if (v === "ppick") key += "|" + (P ? "in" : "out");
  if (H && H.solo) key += "|solo|" + H.ph + "|" + H.battle + "|" + (P && P.st && P.st.m ? P.st.m.id : "");
  else if (H) key += "|" + H.code + "|" + H.battle + "|" + (H.focus == null ? "" : H.focus) + "|" + H.matches.length + "|" + (H.dock ? 1 : 0);
  else if (P && P.st) key += "|" + (P.st.m ? P.st.m.id : "") + "|" + P.st.ph + (koSpec(P.st) ? "|spec" : "");
  else key += "|" + JSON.stringify(D.arg || "");
  if (key !== D.vkey) { D.vkey = key; build(v); toolsRefresh(); }
  else if (D.upd) D.upd(false);
}
function build(v) {
  closePop();
  fpUnmount(); D.fp = null;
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
    return mv.win === -1 ? [`<span class="he">תיקו!</span>`, "gold"] : mv.why === "hp" ? [`<span class="he">נגמרו</span> <span class="en">${mv.R}</span> <span class="he">השאלות${mv.sd ? " והסיבובים המכריעים" : ""} — ניצחון ל-</span><b class="en">${esc(N[mv.win])}</b> <span class="he">לפי לבבות</span>`, "gold"] : [`<span class="he">ניצחון של</span> <b class="en">${esc(N[mv.win])}</b> <span class="muted">(${whyHTML(mv.why)})</span>`, "gold"];
  }
  if (mv.ph === "rev" && mv.res) {
    const r = mv.res;
    if (r.k === "clash") return [`<span class="he">${who === "me" ? "שניכם צדקתם! החרבות התנגשו" : "שניהם צדקו! החרבות התנגשו"}</span>${who === "host" && r.f >= 0 ? ` <span class="muted"><span class="he">· תשובה ראשונה:</span> <span class="en">${esc(N[r.f])}</span></span>` : ""}`, "gold"];
    if (r.k === "miss") return [`<span class="he">${who === "me" ? "שניכם טעיתם. המכות פספסו" : "שניהם טעו. המכות פספסו"}</span>`, "bad"];
    if (who === "me") return r.h === mv.me ? [`<span class="he">צדקת! פגעת ביריב</span>`, "good"] : [`<span class="he">טעות. היריב פגע בך</span>`, "bad"];
    return [`<span class="he">פגיעה של</span> <b class="en">${esc(N[r.h])}</b>`, "good"];
  }
  if (mv.ph === "q") {
    if (who === "me") return mv.my >= 0 ? (H && H.solo ? ["", ""] : [`<span class="he">חכו לתשובה של היריב…</span>`, ""]) : [`<span class="he">בחרו את התשובה הנכונה</span>`, ""];
    return [`<span class="he">מחכים לתשובות…</span>`, ""];
  }
  return ["", ""];
}
function pressUpd(main, mv, phone) {
  const el = qs("#dlPress", main); if (!el) return;
  let txt = "";
  if (mv && mv.ph === "q" && mv.press) {
    if (!phone) txt = "אחד השחקנים ענה! ליריב נשארה שנייה אחת";
    else if (mv.me >= 0 && mv.pressBy !== mv.me && mv.my < 0) txt = "היריב ענה! שנייה אחת...";
    else if (mv.me >= 0 && mv.pressBy === mv.me) txt = "ענית ראשון! ליריב נשארה שנייה אחת";
    else txt = "";
  }
  if (el._t !== txt) { el._t = txt; el.textContent = txt; el.hidden = !txt; }
  const urgent = !!(mv && mv.ph === "q" && mv.press && (!phone || (mv.pressBy !== mv.me && mv.my < 0)));
  const c = qs("#dlClock", main), b = qs("#dlTbar", main);
  if (c) c.classList.toggle("press", urgent); if (b) b.classList.toggle("press", urgent);
  const root = qs(".dl-phone", main) || qs(".dl-focus", main); if (root && phone) root.classList.toggle("dl-urgent", urgent);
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
  // 2.6.4: a big countdown pill (was an 18 px icon + small number that was easy to miss). It keeps its place when empty, so nothing jumps.
  if (el) { const s = left > 0 ? ico("clock", 30, 2.6) + "<b class='en'>" + sec + "</b>" : ""; if (el._s !== s) { el._s = s; el.innerHTML = s; el.classList.toggle("dl-clock", true); el.classList.toggle("on", left > 0); el.classList.toggle("low", left > 0 && left < 5500); el.setAttribute("aria-label", left > 0 ? sec + " seconds" : ""); } }
  if (bar) { const k = dur ? clamp(left / dur, 0, 1) : 0; bar.firstElementChild.style.transform = "scaleX(" + k.toFixed(3) + ")"; bar.classList.toggle("low", left < 3500); }
}
function optsHTML(mv, phone) {
  const q = mv.q, rev = (mv.ph === "rev" || mv.ph === "done") && mv.res;
  return q.c.map((c, i) => {
    let cls = "dl-opt";
    if (rev) { if (i === mv.res.c) cls += " ok"; else if (phone ? mv.my === i : mv.res.pk.includes(i)) cls += " bad"; }
    else if (phone && mv.my === i) cls += " pick";
    let who = "";
    if (!phone && rev) { const ws = mv.names.filter((n, k) => mv.res.pk[k] === i); if (ws.length) who = `<span class="who">${mv.names.map((n, k) => mv.res.pk[k] === i ? `<span class="${mv.away && mv.away[k] ? "dl-away" : ""}">${esc(n)}</span>` : "").join("")}</span>`; }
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
  return `<button type="button" class="dl-pt${p.on ? "" : " offl"}${isAwayP(p) ? " away" : ""}${teamsOn() && p.team >= 0 ? " tm t" + p.team : ""}" data-act="ptile" data-pid="${p.pid}" aria-label="${esc(p.name)}">${avImg(p.avatar, "dl-av", 64)}<span class="nm en${isAwayP(p) ? " dl-away" : ""}">${esc(p.name)}</span>${isAwayP(p) ? `<span class="dl-awaytag he">לא במסך</span>` : ""}<span class="rec"><span class="en">${p.w}-${p.d}-${p.l}</span>${mm && mm[0].ph !== "done" ? " · " + ico("swords", 13, 2.4) : ""}${p.on ? "" : " · " + ico("wifioff", 13, 2.4)}</span></button>`;
}
function fillTiles(box) {
  const ps = [...H.players.values()];
  const sig = ps.map(p => [p.pid, p.name, p.avatar, p.on, isAwayP(p), p.w, p.d, p.l, teamsOn() ? p.team : -1, H.ph === "battle" && matchOf(p.cid) ? matchOf(p.cid)[0].ph : ""].join(":")).join("|");
  if (box._sig === sig) return; box._sig = sig;
  box.innerHTML = ps.length ? ps.map(tileHTML).join("") : `<p class="muted he">מחכים לשחקנים…</p>`;
  qsa("canvas[data-col]", box).forEach(c => drawAvatar(c, c.dataset.col));
}
function chipsHTML(k) {
  const S = H.set;
  let items;
  if (k === "mode") items = Object.keys(MODES).map(v => [v, `<span class="he">${MODES[v][0]}</span>`]);
  else if (k === "level") items = levelKeys().map(v => [v, `<span class="en">${esc(lvl(v).label)}</span> · <span class="he">${esc(lvl(v).he)}</span>`]);
  else if (k === "teams") items = [[0, `<span class="he">בלי קבוצות</span>`], [2, `<span class="he">2 קבוצות</span>`], [3, `<span class="he">3 קבוצות</span>`]];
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
      <button type="button" class="dl-btn" data-act="host" data-teacher-host="1">${ico("swords", 34, 2.4)}<span class="he">פתיחת חדר (מורה / לוח)</span><small class="en">Open a room for the class</small></button>
      <button type="button" class="dl-btn sec" data-act="tojoin">${ico("users", 34, 2.4)}<span class="he">הצטרפות עם קוד</span><small class="en">Join with a code</small></button>
      <button type="button" class="dl-btn sec" data-act="solo" id="dlSoloBtn">${ico("cpu", 34, 2.2)}<span class="he">מול המחשב (שחקן יחיד)</span><small class="en">Single player vs the computer</small></button>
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
  try { document.activeElement && document.activeElement.blur(); } catch (e) {}
  D.pickAv = avNorm(LS.get("gm-duel-avatar", 0));
  show("ppick", { code, name });
}
/* ---- character select (phone), before entering the duel; also "change character" from the waiting room ---- */
VIEWS.ppick = {
  html() {
    const cur = D.pickAv || 0;
    const cards = AVATARS.map((a, i) => !a ? "" : `<button type="button" class="dl-avc${i === cur ? " on" : ""}" data-act="pickav" data-av="${i}" role="radio" aria-checked="${i === cur}" aria-label="${a.n}, ${a.r}">
      <span class="ph">${avImg(i, "dl-av", 256)}</span><span class="nm en">${a.n}</span><span class="rl en">${a.r}</span><span class="ok" aria-hidden="true">${ico("check", 18, 3.2, "#1e1406")}</span></button>`).join("");
    return `<div class="dl-phone dl-pick"><div class="dl-card">
      <h2 class="en dl-pick-t">Choose your character</h2><p class="he dl-pick-s">בחרו את הדמות שלכם. היריב יראה אותה עומדת מולו במבוך.</p>
      <div class="dl-avgrid" role="radiogroup" aria-label="Characters">${cards}</div>
      <button class="dl-btn wide" type="button" data-act="pickgo" id="dlPickGo"${cur ? "" : " disabled"}>${ico(P ? "check" : "swords", 24, 2.6)}<span class="he">${P ? "שמירת הדמות" : "כניסה לדו-קרב"}</span></button>
      ${P ? "" : `<button type="button" class="dl-btn sec wide" data-act="tojoin">${ico("back", 22, 2.6)}<span class="he">חזרה</span></button>`}
      </div>${credit()}</div>`;
  },
  wire() { D.pickAt = now(); }
};
function pickSet(v) {
  D.pickAv = avNorm(v);
  qsa(".dl-avc").forEach(b => { const on = +b.dataset.av === D.pickAv; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
  const go = qs("#dlPickGo"); if (go) go.disabled = !D.pickAv;
}
function pickGo() {
  const v = avNorm(D.pickAv); if (!v) return;
  LS.set("gm-duel-avatar", v); logEv("pick", { avatar: v });
  if (P) { P.avatar = v; D.picking = false; if (P.net) P.net.send({ t: "avatar", avatar: v }); D.vkey = ""; render(); return; }
  const a = D.arg || {}; if (!a.code || !a.name) { show("pjoin", {}); return; }
  D.picking = false; playerJoin(a.code, a.name, v);
}
VIEWS.pconn = {
  html: () => `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-big he">מתחברים לחדר…</div><div class="dl-code">${P ? digits(P.code) : ""}</div><p class="muted he">זה לוקח כמה שניות.</p>
    <p class="dl-err he" id="dlConnMsg" role="alert" style="display:none">אין חיבור לשרת של החדר. בדקו את הרשת, או נסו אינטרנט סלולרי.</p>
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
      <p class="muted he dl-modehint" id="dlModeHint"></p>
      <div class="dl-lbl he">חלוקה לקבוצות</div><div class="dl-chips" id="dlc-teams">${chipsHTML("teams")}</div>
      <div class="dl-lbl he">רמת קושי</div><div class="dl-chips" id="dlc-level">${chipsHTML("level")}</div>
      <div class="dl-lbl he">לבבות לכל שחקן</div><div class="dl-chips" id="dlc-hits">${chipsHTML("hits")}</div>
      <div class="dl-lbl he">סיבובים בכל קרב</div><div class="dl-chips" id="dlc-rounds">${chipsHTML("rounds")}</div>
      <div class="dl-lbl he">זמן לכל שאלה</div><div class="dl-chips" id="dlc-timer">${chipsHTML("timer")}</div>
      <p class="muted" id="dlTopics"></p></div>
    <div class="dl-card dl-plcard">
      <h3><span class="he">שחקנים</span> · <span id="dlCount" class="en">0</span></h3>
      <div class="dl-players" id="dlPlayers"></div>
      <div class="dl-teampanel" id="dlTeamPanel" style="display:none"></div>
      <div class="dl-row" style="margin-top:16px"><button type="button" class="dl-btn" data-act="start" id="dlStart">${ico("swords", 26, 2.4)}<span class="he">התחלת הקרב</span></button>
      <button type="button" class="dl-btn sec" data-act="exit" id="dlLeaveRoom">${ico("logout", 22)}<span class="he">יציאה מהחדר</span></button>
      <span class="muted he" id="dlStartHint"></span></div>
    </div></div>${credit()}</div>`,
  wire(main) {
    qrInto(qs("#dlQr", main), H.code);
    const t = qs("#dlTopics", main); const n = deckSize(H.set.level);
    t.innerHTML = `<span class="he">הנושאים וסוגי השאלות לפי הבחירה בתפריט המבוך</span> · <span class="en">${n}</span> <span class="he">שאלות</span>`;
    D.upd = () => {
      const tm = teamsOn(), pl = qs("#dlPlayers", main), tp = qs("#dlTeamPanel", main);
      pl.style.display = tm ? "none" : ""; tp.style.display = tm ? "" : "none";
      fillTeams(tp); if (!tm) fillTiles(pl);
      const on = [...H.players.values()].filter(p => p.on).length;
      qs("#dlCount", main).textContent = String(H.players.size);
      const tc = tm ? teamCheck() : "";
      const b = qs("#dlStart", main); b.disabled = on < 2 || !!tc;
      qs("#dlStartHint", main).textContent = on < 2 ? "צריך לפחות 2 שחקנים" : (tm ? "" : (H.set.mode === "all" && on % 2 ? "מספר אי-זוגי: שחקן אחד יילחם בגובלין" : H.set.mode === "ko" && on % 2 ? "מספר אי-זוגי: שחקן אחד עולה אוטומטית לשלב הבא" : ""));
      const mh = qs("#dlModeHint", main); if (mh) mh.textContent = H.set.mode === "ko" ? "טורניר פירמידה: המנצחים עולים לשלב הבא, המפסידים צופים בקרבות עד שנשאר מקום ראשון." : H.set.mode === "all" ? "כולם משחקים בכל סבב." : "";
    };
  }
};
/* ---- 2.7.0: the teacher's team board (lobby): big text, tap a player then a team, or drag ---- */
function fillTeams(box, force) {
  if (!H) return; if (!teamsOn()) { if (box._sig) { box._sig = ""; box.innerHTML = ""; } return; }
  const n = teamCount(), ps = [...H.players.values()].sort((a, b) => a.pid - b.pid);
  if (D.tsel && !ps.some(p => p.pid === D.tsel)) D.tsel = 0;
  const sig = [n, H.tsplit, D.tsel, teamCheck(), ps.map(p => [p.pid, p.name, p.avatar, p.on, isAwayP(p), p.team].join(":")).join("|")].join("#");
  if (!force && box._sig === sig) return; box._sig = sig;
  const sz = teamSizes(), sel = ps.find(p => p.pid === D.tsel), msg = teamCheck();
  let h = `<div class="dl-ttools"><span class="dl-tsplit he">אופן החלוקה: <b>${SPLIT_HE[H.tsplit] || ""}</b></span>
    <button type="button" class="dl-btn sec" data-act="tauto">${ico("users", 24, 2.4)}<span class="he">חלוקה אוטומטית</span></button>
    <button type="button" class="dl-btn sec" data-act="trand">${ico("shuffle", 24, 2.4)}<span class="he">חלוקה אקראית</span></button></div>
    <p class="dl-thelp he">${sel ? `בחרתם את <b class="en">${esc(sel.name)}</b>. לחצו על הקבוצה שאליה להעביר אותו.` : "להעברה: לחצו על שחקן ואז על קבוצה, או גררו את השחקן לקבוצה אחרת."}</p>
    <div class="dl-tcols" style="--n:${n}">`;
  for (let i = 0; i < n; i++) {
    const mem = ps.filter(p => p.team === i);
    h += `<div class="dl-tcol t${i}${sel ? " pick" : ""}" data-act="tdrop" data-team="${i}">
      <div class="dl-thead"><span class="num en">${i + 1}</span><span class="nm he">${TEAMS[i].full}</span><span class="cnt"><b class="en">${sz[i]}</b></span></div>
      <div class="dl-tlist">${mem.length ? mem.map(p => `<button type="button" class="dl-tp${p.pid === D.tsel ? " sel" : ""}${p.on ? "" : " offl"}" draggable="true" data-act="tpick" data-pid="${p.pid}" aria-pressed="${p.pid === D.tsel}">${avImg(p.avatar, "dl-av", 48)}<span class="nm en${isAwayP(p) ? " dl-away" : ""}">${esc(p.name)}</span></button>`).join("") : `<p class="dl-tempty he">אין שחקנים בקבוצה</p>`}</div>
      ${sel && sel.team !== i ? `<div class="dl-there he">${ico("check", 22, 3)} להעביר לכאן</div>` : ""}
    </div>`;
  }
  h += `</div><div class="dl-tsum he">גודל הקבוצות: <b class="en">${sz.join(" · ")}</b></div><div class="dl-tmsg he" id="dlTMsg" role="alert">${esc(msg)}</div>`;
  box.innerHTML = h;
}
function refreshTeams(force) { const b = qs("#dlTeamPanel"); if (b && H) fillTeams(b, force); const st = qs("#dlStart"); if (st && H) { const on = [...H.players.values()].filter(p => p.on).length; st.disabled = on < 2 || !!teamCheck(); } }
/* ---- host battle: all pairs ---- */
function onlineN() { return H ? [...H.players.values()].filter(p => p.on).length : 0; }
function goblinNote() {
  if (!H || H.solo) return "";
  const g = H.matches.filter(m => m.s.some(x => x.bot && !x.npc));
  if (!g.length) return "";
  const late = [...H.players.values()].filter(p => p.late).length, off = H.players.size - onlineN();
  let why = "מספר השחקנים ששיחקו בסבב היה אי-זוגי";
  if (late) why = "שחקן הצטרף אחרי תחילת הסבב";
  else if (off) why = "שחקן לא מחובר לא שובץ בסבב";
  return '<span class="dl-gnote he" id="dlGNote">מול Goblin: ' + why + '</span>';
}
function goblinNoteUpd(main) { const el = qs("#dlGNote", main), h = goblinNote(); if (!h) { if (el) el.remove(); return; } if (el) { const t = el; const tmp = document.createElement("div"); tmp.innerHTML = h; if (t.textContent !== tmp.textContent) t.textContent = tmp.textContent; } }
function battleHead(extra) {
  return `<div class="dl-bhead">${extra || ""}<span class="bt"><span class="he">סבב</span> <span class="en">${H.battle}</span></span><span class="muted he">${MODES[H.set.mode][0]}</span>${goblinNote()}<span style="flex:1"></span>
    <button type="button" class="dl-btn sec" data-act="roster">${ico("users", 22)}<span class="he">שחקנים</span> <span class="en" id="dlCount">${onlineN()}</span></button>
    <button type="button" class="dl-btn sec" data-act="endbattle">${ico("skip", 22)}<span class="he">סיום הסבב</span></button></div>${teamBarHTML()}`;
}
VIEWS.grid = {
  html: () => `<div class="dl-wrap dl-battle">${battleHead()}<div id="dlKoWrap">${koHeadHTML()}</div><div class="dl-grid" style="--cols:${H.matches.length <= 1 ? 1 : H.matches.length <= 4 ? 2 : H.matches.length <= 9 ? 3 : 4}">${H.matches.map(m => `<button type="button" class="dl-mc" data-act="focus" data-mid="${m.id}" aria-label="הגדלת הקרב"><canvas id="mc-${m.id}"></canvas><div class="mq" id="mq-${m.id}"></div><div class="ms"><span id="mr-${m.id}"></span><span id="mt-${m.id}"></span></div></button>`).join("")}</div></div>${dockHTML()}`,
  wire(main) {
    wireDock(main);
    H.matches.forEach(m => D.canvases.push({ cv: qs("#mc-" + m.id, main), V: () => matchView(m, -1) }));
    D.tick = () => {
      H.matches.forEach(m => {
        const mv = matchView(m, -1), q = qs("#mq-" + m.id, main), r = qs("#mr-" + m.id, main), tt = qs("#mt-" + m.id, main);
        const qh = m.ph === "done" ? sayFor(mv, "host")[0] : promptHTML(mv.q.p);
        if (q && q._h !== qh) { q._h = qh; q.innerHTML = qh; q.style.direction = m.ph === "done" ? "rtl" : "ltr"; }
        const rl = m.ph === "done" ? "" : roundLabel(mv); if (r && r._h !== rl) { r._h = rl; r.innerHTML = rl; }
        if (tt) { const s = m.ph === "q" ? Math.ceil(mv.left / 1000) + "s" : ""; if (tt._s !== s) { tt._s = s; tt.textContent = s; } tt.classList.toggle("dl-pressclock", !!(m.ph === "q" && mv.press)); }
      });
    };
    D.upd = () => { const c = qs("#dlCount", main); if (c) c.textContent = String(onlineN()); teamBarUpd(main); koHeadUpd(main); goblinNoteUpd(main); };
  }
};
/* ---- host battle: one duel big ---- */
VIEWS.focus = {
  html() {
    const m = featured(); if (!m) return "";
    const back = H.matches.length > 1 ? `<button type="button" class="dl-btn sec" data-act="grid">${ico("grid", 22)}<span class="he">כל הזוגות</span></button>` : "";
    return `<div class="dl-wrap dl-battle">${battleHead(back)}<div id="dlKoWrap">${koHeadHTML()}</div>
      <div class="dl-focus"><canvas class="big" id="dlBig"></canvas>
        <div class="dl-qbox"><div class="dl-qtop"><span id="dlRound"></span><span class="en" id="dlTopic"></span><span id="dlClock"></span></div>
          <div class="dl-tbar" id="dlTbar"><i></i></div><div class="dl-press he" id="dlPress" hidden></div>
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
      timerUpd(qs("#dlClock", main), qs("#dlTbar", main), mv.left, mv.dur); pressUpd(main, mv, false);
      const rl = m.ph === "done" ? "" : roundLabel(mv), re = qs("#dlRound", main); if (re._h !== rl) { re._h = rl; re.innerHTML = rl; }
      const tp = qs("#dlTopic", main); if (tp.textContent !== mv.q.tp) tp.textContent = mv.q.tp;
      const qk = mv.rn + ":" + mv.q.p; if (qk !== lastQ) { lastQ = qk; qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); }
      const ok = mv.ph + ":" + mv.rn + ":" + mv.ans.join(); if (ok !== lastO) { lastO = ok; qs("#dlOpts", main).innerHTML = optsHTML(mv, false); }
      const [s, cls] = sayFor(mv, "host"); const sk = s + cls; if (sk !== lastS) { lastS = sk; const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
      const ln = qs("#dlLine", main);
      if (ln) { const nx = H.queue.slice(2, 5).map(c => H.players.get(c)).filter(Boolean).map(p => esc(p.name)).join(" · "); const h = nx ? `<span class="he">הבאים בתור:</span> <span class="en">${nx}</span>` : ""; if (ln._h !== h) { ln._h = h; ln.innerHTML = h; } }
    };
    D.upd = () => { const c = qs("#dlCount", main); if (c) c.textContent = String(onlineN()); teamBarUpd(main); koHeadUpd(main); goblinNoteUpd(main); };
  }
};
function boardHTML(rows, meName) {
  return `<div class="dl-board">${rows.map((p, i) => `<div class="dl-br${p.name === meName ? " me" : ""}"><span class="r">${i < 3 ? ico(i === 0 ? "crown" : "trophy", 22, 2.4, ["#ffd04a", "#d6dbe3", "#d08a4a"][i]) : i + 1}</span><span class="n en">${p.team >= 0 ? `<i class="dl-td t${p.team}"></i>` : ""}<span class="${p.away ? "dl-away" : ""}">${esc(p.name)}</span></span><span class="w"><span class="he">ניצחונות:</span> <b class="en">${p.w}</b></span></div>`).join("")}</div>`;
}
VIEWS.between = {
  html: () => koOn() && H.T ? koBetweenHTML() : `<div class="dl-wrap dl-wide"><div class="dl-card"><h2><span class="he">סוף סבב</span> <span class="en">${H.battle}</span></h2>
    <div class="dl-results">${H.results.filter(r => r.b === H.battle).map(r => `<div class="dl-res">${r.w === -1 ? `${nmSpan(r.names[0], cidAwayByName(r.names[0]))} · ${nmSpan(r.names[1], cidAwayByName(r.names[1]))} · <span class="he">תיקו</span>` : `${ico("crown", 20, 2.4, "#ffd04a")} <b>${nmSpan(r.names[r.w], cidAwayByName(r.names[r.w]))}</b> <span class="he">ניצח/ה את</span> ${nmSpan(r.names[1 - r.w], cidAwayByName(r.names[1 - r.w]))} <span class="muted">(${whyHTML(r.why, H.set.rounds)})</span>`}</div>`).join("")}</div>
    ${teamsOn() ? `<h3 class="he">טבלת הקבוצות</h3>${teamTableHTML(teamBoard(), -1)}<p class="muted he dl-tnote">ניצחון בקרב נותן נקודה לקבוצה. תיקו: חצי נקודה לכל קבוצה. קרב מול הגובלין לא נספר.</p>` : ""}
    <h3 class="he">טבלת ניצחונות</h3>${boardHTML(board().map(p => Object.assign({}, p, { away: isAwayP(p) })))}
    <div class="dl-row" style="margin-top:16px"><button type="button" class="dl-btn" data-act="next">${ico("swords", 24, 2.4)}<span class="he">הסבב הבא</span></button>
      <button type="button" class="dl-btn sec" data-act="final">${ico("trophy", 24, 2.4)}<span class="he">תוצאות סופיות</span></button></div></div></div>${dockHTML()}`,
  wire(main) {
    wireDock(main);
    if (koOn() && H.T) D.tick = () => { const e = qs("#dlKoNext", main); if (e && H.T.nextAt) e.textContent = String(Math.max(0, Math.ceil((H.T.nextAt - now()) / 1000))); };
  }
};
function koBetweenHTML() {
  const T = H.T, st = T.stages[T.stage - 1], nx = koStageName(koAlive().length, T.stage + 1);
  const res = H.results.filter(r => r.b === H.battle).map(r => `<div class="dl-res">${ico("crown", 20, 2.4, "#ffd04a")} <b>${nmSpan(r.names[r.w < 0 ? 0 : r.w], false)}</b> <span class="he">עולה לשלב הבא</span> <span class="muted he">(ניצח/ה את</span> ${nmSpan(r.names[r.w < 0 ? 1 : 1 - r.w], false)}<span class="muted he">)</span></div>`).join("");
  return `<div class="dl-wrap dl-wide"><div class="dl-card"><h2><span class="he">סוף</span> <span class="he">${esc(st.name)}</span></h2>
    <div class="dl-results">${res}${st.bye ? `<div class="dl-res">${nmSpan(koName(st.bye), awayOf(st.bye))} <span class="he">· עולה אוטומטית לשלב הבא</span></div>` : ""}</div>
    ${koBracketHTML(false)}
    <p class="he dl-konext">השלב הבא: <b>${esc(nx)}</b> · <span class="muted">מתחיל אוטומטית בעוד</span> <b class="en" id="dlKoNext"></b></p>
    <div class="dl-row" style="margin-top:12px"><button type="button" class="dl-btn" data-act="next">${ico("swords", 24, 2.4)}<span class="he">התחל שלב הבא</span></button>
      <button type="button" class="dl-btn sec" data-act="final">${ico("trophy", 24, 2.4)}<span class="he">סיום הטורניר</span></button></div></div></div>${dockHTML()}`;
}
function koPodiumHTML(pod, phone) {
  const lab = ["מקום 1", "מקום 2", "חצי גמר"];
  const order = [1, 0, 2].filter(i => pod[i] && pod[i].length);
  return `<div class="dl-podium dl-kopod${phone ? " phone" : ""}">${order.map(i => `<div class="pd"><div class="pl he">${lab[i]}</div>${pod[i].map(x => `<div class="pp">${avImg(x[1], "dl-av", 64)}<div class="pn en${x[2] ? " me" : ""}">${esc(x[0])}</div></div>`).join("")}<div class="blk" style="height:${[120, 86, 64][i]}px">${i + 1}</div></div>`).join("")}</div>`;
}
function koPodiumHost() { return koPodium().map(col => col.map(c => [koName(c), koAv(c), false])); }
VIEWS.final = {
  html() {
    if (koOn() && H.T) return `<div class="dl-wrap dl-wide"><div class="dl-card dl-center"><h2 class="he">אלוף הטורניר</h2>
      ${koPodiumHTML(koPodiumHost(), false)}
      ${koBracketHTML(false)}
      <div class="dl-row" style="margin-top:16px;justify-content:center"><button type="button" class="dl-btn" data-act="again">${ico("play", 22, 2.6)}<span class="he">טורניר חדש באותו חדר</span></button>
        <button type="button" class="dl-btn sec" data-act="exit">${ico("logout", 22)}<span class="he">סגירת החדר</span></button></div></div></div>`;
    const B = board(), top = B.slice(0, 3), order = [1, 0, 2].filter(i => top[i]);
    return `<div class="dl-wrap dl-wide"><div class="dl-card dl-center"><h2 class="he">אלופי הדו-קרב</h2>
      <div class="dl-podium">${order.map(i => `<div class="pd">${avImg(top[i].avatar, "dl-av", 64)}<div class="pn en${isAwayP(top[i]) ? " dl-away" : ""}">${esc(top[i].name)}</div><div class="blk" style="height:${[120, 86, 64][i]}px">${i + 1}</div></div>`).join("")}</div>
      ${teamsOn() ? (() => { const tb = teamBoard(), tie = tb.length > 1 && tb[0].pts === tb[1].pts; return `<h3 class="he">${tie ? "תיקו בין הקבוצות" : "הקבוצה המנצחת: " + TEAMS[tb[0].i].full}</h3>${teamTableHTML(tb, -1)}`; })() : ""}
      ${boardHTML(B)}
      <div class="dl-row" style="margin-top:16px;justify-content:center"><button type="button" class="dl-btn" data-act="again">${ico("play", 22, 2.6)}<span class="he">משחק חדש באותו חדר</span></button>
        <button type="button" class="dl-btn sec" data-act="exit">${ico("logout", 22)}<span class="he">סגירת החדר</span></button></div></div></div>`;
  },
  wire(main) { qsa("canvas[data-col]", main).forEach(c => drawAvatar(c, c.dataset.col)); }
};
/* ---- phone views ---- */
VIEWS.pwait = {
  html: () => `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-me-av" id="dlAva"></div>
    <div class="dl-big en" id="dlMe"></div><div class="dl-avrole en" id="dlRole"></div><div class="dl-myteam" id="dlMyTeam" style="display:none"></div><p class="he">נכנסת! מחכים שהמורה יתחיל את הקרב.</p>
    <p class="muted"><span class="he">שחקנים בחדר:</span> <b class="en" id="dlN"></b></p>
    <button type="button" class="dl-btn sec" data-act="changeav">${ico("users", 22)}<span class="he">החלפת דמות</span></button></div>${credit()}</div>`,
  wire(main) {
    D.upd = () => {
      const st = P.st, av = avOr(st.me.avatar || P.avatar); qs("#dlMe", main).textContent = st.me.name; qs("#dlN", main).textContent = String(st.n);
      const a = qs("#dlAva", main); if (a._v !== av) { a._v = av; a.innerHTML = avImg(av, "dl-av big", 256); qs("#dlRole", main).textContent = AVATARS[av].n + " · " + AVATARS[av].r; }
      const mt = qs("#dlMyTeam", main), tm = st.tm;
      if (tm && tm.me >= 0 && TEAMS[tm.me]) {
        const k = tm.me + ":" + tm.sizes[tm.me] + ":" + (tm.mates || []).join(",");
        if (mt._k !== k) { mt._k = k; mt.className = "dl-myteam t" + tm.me; mt.style.display = ""; mt.innerHTML = `<div class="lbl he">הקבוצה שלך</div><div class="big he"><b class="num en">${tm.me + 1}</b> ${TEAMS[tm.me].full}</div><div class="sub he"><span class="en">${tm.sizes[tm.me]}</span> שחקנים בקבוצה</div>${tm.mates && tm.mates.length ? `<div class="mates"><span class="he">חברים לקבוצה:</span> <span class="en">${tm.mates.map(esc).join(", ")}</span></div>` : ""}`; }
      } else if (mt._k !== "") { mt._k = ""; mt.style.display = "none"; mt.innerHTML = ""; }
    };
  }
};
VIEWS.pfight = {
  html: () => `<div class="dl-phone">
    <div class="dl-qtop"><span id="dlRound"></span><span id="dlTeam"></span><span id="dlClock"></span></div>
    <div class="dl-tbar" id="dlTbar"><i></i></div><div class="dl-press he" id="dlPress" hidden></div>
    <div class="dl-fp" id="dlFp"><canvas class="dl-fpfx" aria-hidden="true"></canvas></div>
    <div class="dl-hpbar"><span class="side"><span class="chip" id="dlA0"></span><span class="nm en" id="dlN0"></span><span id="dlH0"></span></span><span class="side"><span id="dlH1"></span><span class="nm en" id="dlN1"></span><span class="chip" id="dlA1"></span></span></div>
    <div class="dl-say" id="dlSay" aria-live="polite"></div>
    <div class="dl-qbox"><div class="dl-q" id="dlQ"></div><div class="dl-opts" id="dlOpts"></div></div></div>`,
  wire(main) {
    const liveV = () => { const mv = P && P.st && P.st.m; if (!mv) return null; const v = Object.assign({}, mv); if (v.res) v.res = Object.assign({}, v.res, { ra: v.res.ra + (now() - P.recvAt) }); return v; };
    const box = qs("#dlFp", main);
    if (fpMount(box)) D.fp = liveV;   // first person: the maze's own 3D view, opponent in front of you
    else { box.outerHTML = '<canvas class="mini" id="dlMini"></canvas>'; D.canvases.push({ cv: qs("#dlMini", main), V: liveV }); }
    let lastQ = "", lastO = "", lastS = "";
    D.tick = () => {
      const mv = P && P.st && P.st.m; if (!mv) return;
      const left = mv.ph === "q" ? leftOf(mv, P.recvAt) : 0;
      timerUpd(qs("#dlClock", main), qs("#dlTbar", main), left, mv.dur); pressUpd(main, Object.assign({}, mv, { left }), true);
      if (mv.ph === "q" && mv.my < 0) { const s = Math.ceil(left / 1000), k = mv.id + ":" + mv.rn + ":" + s; if (s > 0 && s <= 3 && !P.ticked[k]) { P.ticked[k] = 1; SND.tick(); } }
    };
    D.upd = () => {
      const mv = P.st.m; if (!mv) return;
      const me = mv.me, op = 1 - me;
      const rl = mv.ph === "done" ? "" : roundLabel(mv), re = qs("#dlRound", main); if (re._h !== rl) { re._h = rl; re.innerHTML = rl; }
      const tc = qs("#dlTeam", main), tk = P.st.tm && mv.tm && mv.tm[me] >= 0 ? teamChipHTML(mv.tm[me]) : ""; if (tc && tc._h !== tk) { tc._h = tk; tc.innerHTML = tk; }
      [0, 1].forEach(i => { const n = qs("#dlN" + i, main); n.textContent = (i === me ? "\u25B8 " : "") + mv.names[i]; n.classList.toggle("dl-away", !!(mv.away && mv.away[i])); n.classList.toggle("me", i === me); ["t0", "t1", "t2"].forEach(c => n.classList.remove(c)); if (P.st.tm && mv.tm && mv.tm[i] >= 0) n.classList.add("t" + mv.tm[i]); const hh = heartsHTML(mv.hp[i], mv.max, i === me ? 20 : 16); const he = qs("#dlH" + i, main); if (he._h !== hh) { he._h = hh; he.innerHTML = hh; }
        const ae = qs("#dlA" + i, main), av = mv.bot && mv.bot[i] && !avNorm(mv.av && mv.av[i]) ? -1 : avOr(mv.av && mv.av[i]); if (ae && ae._v !== av) { ae._v = av; ae.innerHTML = av < 0 ? "" : avImg(av, "dl-av", 64); } });
      void op;
      const qk = mv.rn + ":" + mv.q.p; if (qk !== lastQ) { lastQ = qk; qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); }
      const ok = mv.ph + ":" + mv.rn + ":" + mv.my + ":" + (mv.res ? mv.res.n : ""); if (ok !== lastO) { lastO = ok; qs("#dlOpts", main).innerHTML = optsHTML(mv, true); }
      const [s, cls] = sayFor(mv, "me"); const sk = s + cls; if (sk !== lastS) { lastS = sk; const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
    };
  }
};
VIEWS.pwatch = {
  html: () => `<div class="dl-phone"><div class="dl-kohead-p" id="dlKoHead" hidden></div><div class="dl-tline" id="dlTeam"></div><div class="dl-say gold" id="dlWatchT"><span class="he">צופים בקרב</span></div>
    <canvas class="mini" id="dlMini"></canvas><div class="dl-say" id="dlSay"></div>
    <div class="dl-qbox"><div class="dl-q" id="dlQ" style="font-size:20px"></div></div><div class="dl-watchlist" id="dlWatchList"></div><p class="dl-center he" id="dlLine"></p></div>`,
  wire(main) {
    D.canvases.push({ cv: qs("#dlMini", main), V: () => { const mv = P && P.st ? specWatch(P.st) : null; if (!mv) return null; const v = Object.assign({}, mv); if (v.res) v.res = Object.assign({}, v.res, { ra: v.res.ra + (now() - P.recvAt) }); return v; } });
    D.upd = () => {
      const st = P.st, mv = specWatch(st);
      koHeadPhone(main, st);
      const tc = qs("#dlTeam", main), tk = st.tm && st.tm.me >= 0 ? teamChipHTML(st.tm.me) : ""; if (tc && tc._h !== tk) { tc._h = tk; tc.innerHTML = tk; }
      if (mv) { qs("#dlQ", main).innerHTML = promptHTML(mv.q.p); const [s, cls] = sayFor(mv, "watch"); const el = qs("#dlSay", main); el.innerHTML = s; el.className = "dl-say " + cls; }
      const wl = qs("#dlWatchList", main);
      if (wl) {
        const ws = st.ko && st.watches ? st.watches : [];
        const h = ws.length > 1 ? ws.map(w => `<button type="button" class="dl-wchip${mv && w.id === mv.id ? " on" : ""}" data-act="watchpick" data-mid="${w.id}"><span class="en ${w.away && w.away[0] ? "dl-away" : ""}">${esc(w.names[0])}</span> <span class="he">נגד</span> <span class="en ${w.away && w.away[1] ? "dl-away" : ""}">${esc(w.names[1])}</span></button>`).join("") : "";
        if (wl._h !== h) { wl._h = h; wl.innerHTML = h; }
      }
      if (st.ko) { qs("#dlLine", main).innerHTML = st.ko.out ? `<span class="he">הודחת מהטורניר. אפשר לצפות בקרבות שנשארו.</span>` : st.ko.bye ? `<span class="he">עלית אוטומטית לשלב הבא. צופים בקרבות.</span>` : `<span class="he">הקרב שלך נגמר. צופים בקרבות האחרים.</span>`; return; }
      qs("#dlLine", main).innerHTML = st.mode === "arena" && st.line ? `<span class="he">המקום שלך בתור:</span> <b class="en">${st.line}</b>` : `<span class="he">הקרב שלך יתחיל בסבב הבא.</span>`;
    };
  }
};
VIEWS.pboard = {
  html: () => P && P.st && P.st.ko ? koPhoneBoardHTML(P.st) : `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-big he" id="dlT"></div>
    <p><span class="he">המקום שלך:</span> <b class="en" id="dlRank" style="font-size:28px"></b></p>
    <p class="muted"><span class="he">ניצחונות</span> <b class="en" id="dlW"></b> · <span class="he">תיקו</span> <b class="en" id="dlD"></b> · <span class="he">הפסדים</span> <b class="en" id="dlL"></b></p>
    <div id="dlTeamRes" style="display:none;text-align:start"></div><div id="dlBoard" style="text-align:start"></div></div></div>`,
  wire(main) {
    D.upd = () => {
      const st = P.st;
      if (st.ko) { const k = st.ko.next; const box = qs(".dl-phone .dl-card", main); return; }
      const tr = qs("#dlTeamRes", main);
      if (st.tm && st.tm.n) {
        const rows = []; for (let i = 0; i < st.tm.n; i++) rows.push({ i, pts: st.tm.pts[i] || 0, size: st.tm.sizes[i] || 0 });
        rows.sort((a, b) => b.pts - a.pts || a.i - b.i);
        const hh = `<h3 class="he">הקבוצות</h3>${teamTableHTML(rows, st.tm.me)}`;
        if (tr._h !== hh) { tr._h = hh; tr.innerHTML = hh; tr.style.display = ""; }
      } else if (tr._h) { tr._h = ""; tr.innerHTML = ""; tr.style.display = "none"; }
      qs("#dlT", main).textContent = st.ph === "final" ? "המשחק נגמר!" : "הסבב נגמר";
      qs("#dlRank", main).textContent = st.rank + " / " + st.n; qs("#dlW", main).textContent = st.me.w; qs("#dlD", main).textContent = st.me.d; qs("#dlL", main).textContent = st.me.l;
      const h = boardHTML(st.board.map(r => ({ name: r[0], w: r[1], d: r[2], l: r[3], team: r[5] == null ? -1 : r[5], away: !!r[6] })), st.me.name); const b = qs("#dlBoard", main); if (b._h !== h) { b._h = h; b.innerHTML = h; }
    };
  }
};
/* ---------- 2.6.3: single player - you against a computer opponent (NPC), on this device only ----------
   No network at all: the same host logic runs here and talks to the same player logic through a local loopback,
   so the duel looks and plays exactly like an online one (first person, clash / hit / scar / knock-out). */
const SOLO_CID = "solo-me";
const NPC = {
  easy:   { acc: .45, t: [.55, .92], tm: 1.5, he: "קל",     en: "Easy",   d: "יריב איטי שטועה לא מעט. יותר זמן לכל שאלה." },
  medium: { acc: .68, t: [.35, .75], tm: 1,   he: "בינוני", en: "Medium", d: "יריב רגיל. עונה בקצב בינוני וטועה לפעמים." },
  hard:   { acc: .88, t: [.18, .5],  tm: 1,   he: "קשה",    en: "Hard",   d: "יריב מהיר שכמעט לא טועה." }
};
function soloCfg() {
  const c = LS.get("gm-duel-solo", {}) || {};
  const av = avNorm(c.av) || avNorm(LS.get("gm-duel-avatar", 0)) || 1;
  let npc = avNorm(c.npc); if (npc === av) npc = 0;
  return { av, npc, diff: NPC[c.diff] ? c.diff : "medium", name: cleanName(c.name || LS.get("gm-duel-name", "")) };
}
function soloStart(cfg) {
  soloStop(); if (H) hostClose(); if (P) playerStop();
  LS.set("gm-duel-solo", { av: cfg.av, npc: cfg.npc, diff: cfg.diff, name: cfg.name });
  if (cfg.name) LS.set("gm-duel-name", cfg.name);
  LS.set("gm-duel-avatar", cfg.av);
  const level = (typeof LEVELS !== "undefined" && LEVELS[settings.level]) ? settings.level : "normal";
  const nd = NPC[cfg.diff] || NPC.medium;
  let npcAv = avNorm(cfg.npc);
  if (!npcAv || npcAv === cfg.av) { const pool = [1, 2, 3, 4, 5, 6, 7, 8].filter(i => i !== cfg.av); npcAv = pool[Math.floor(Math.random() * pool.length)]; }
  H = {
    code: "solo", solo: true, status: "solo", players: new Map(), banned: new Set(), nextPid: 1, mid: 1,
    set: { mode: "all", level, hits: 3, rounds: 7, timer: 0, tmul: nd.tm },
    ph: "lobby", battle: 0, matches: [], played: new Set(), queue: [], deck: [], dp: 0, focus: null,
    dock: false, dirty: true, lastB: 0, results: [], sndAt: 0, tickT: 0,
    npc: { name: AVATARS[npcAv].n, avatar: npcAv, acc: nd.acc, tw: nd.t, diff: cfg.diff }, cfg
  };
  // loopback: what the host "sends" arrives at the player a moment later, and the other way round
  H.net = { links: {}, send(cid, m) { if (cid !== SOLO_CID) return; const c = JSON.parse(JSON.stringify(m)); setTimeout(() => { if (P && P.solo) playerMsg(c); }, 0); }, broadcast() {}, close() {}, forget() {} };
  P = { code: "solo", solo: true, cid: SOLO_CID, name: cfg.name || "אני", avatar: cfg.av, pid: 0, st: null, recvAt: 0, seen: {}, ticked: {}, status: "ready", helloT: 0, rc: 0, via: "solo",
    net: { send(m) { setTimeout(() => { if (H && H.solo) hostRecv(m, SOLO_CID); }, 0); }, close() {} } };
  H.tickT = setInterval(hostTick, 100);
  logEv("solo", { diff: cfg.diff, npc: npcAv, level });
  sendHello();
  setTimeout(soloBattle, 30);
  render();
}
function soloBattle() {
  if (!H || !H.solo) return;
  const p = H.players.get(SOLO_CID); if (!p) { setTimeout(soloBattle, 30); return; }
  H.deck = buildDeck(H.set.level); H.dp = 0; H.deckLevel = H.set.level;
  if (H.deck.length < 4) { soloStop(); show("solo"); toast("אין מספיק שאלות. בחרו עוד נושאים בהגדרות המבוך"); return; }
  H.battle = 1; H.matches = [mkMatch(p, null)]; H.focus = null;
  H.ph = "battle"; H.dirty = true; music("fight"); SND.round();
  render();
}
function soloStop() {
  if (H && H.solo) { clearInterval(H.tickT); H = null; }
  if (P && P.solo) P = null;
}
function soloAgain() { const c = H && H.solo ? H.cfg : soloCfg(); soloStart(c); }
/* set-up screen */
VIEWS.solo = {
  html() {
    const c = D.soloCfg = D.soloCfg || soloCfg();
    const avBtn = (i, row) => { const a = AVATARS[i]; const on = row === "me" ? c.av === i : c.npc === i; const off = row === "npc" && c.av === i;
      return `<button type="button" class="dl-avs${on ? " on" : ""}" data-act="solo${row}" data-av="${i}" aria-pressed="${on}"${off ? " disabled" : ""} aria-label="${a.n}, ${a.r}">${avImg(i, "dl-av", 64)}<span class="en">${a.n}</span></button>`; };
    const row = r => [1, 2, 3, 4, 5, 6, 7, 8].map(i => avBtn(i, r)).join("");
    const diffs = Object.keys(NPC).map(k => { const n = NPC[k]; return `<button type="button" class="dl-diff${c.diff === k ? " on" : ""}" data-act="solodiff" data-d="${k}" aria-pressed="${c.diff === k}"><b class="he">${n.he}</b><small class="en">${n.en}</small><span class="he">${n.d}</span></button>`; }).join("");
    return `<div class="dl-phone dl-solo"><div class="dl-card">
      <h2 class="he">${ico("cpu", 30, 2.2)} דו-קרב מול המחשב</h2>
      <p class="he dl-solo-s">עונים על שאלות דקדוק מול יריב ממוחשב, ישר במבוך. בלי קוד ובלי חיבור.</p>
      <div class="dl-field"><label for="dlSName" class="he">השם שלך</label><input id="dlSName" maxlength="16" autocomplete="off" value="${esc(c.name || "")}" placeholder="אני"></div>
      <h3 class="he">הדמות שלך</h3><div class="dl-avrow" data-row="me">${row("me")}</div>
      <h3 class="he">היריב</h3><div class="dl-avrow" data-row="npc"><button type="button" class="dl-avs rnd${c.npc ? "" : " on"}" data-act="solonpc" data-av="0" aria-pressed="${!c.npc}" aria-label="יריב אקראי"><span class="dl-av rndi">${ico("shuffle", 30, 2.2)}</span><span class="he">אקראי</span></button>${row("npc")}</div>
      <h3 class="he">רמת היריב</h3><div class="dl-diffs">${diffs}</div>
      <p class="muted he dl-solo-n">השאלות לפי הרמה והנושאים שבחרתם בהגדרות המבוך.</p>
      <button class="dl-btn wide" type="button" data-act="solostart" id="dlSoloGo">${ico("swords", 26, 2.4)}<span class="he">התחלת הדו-קרב</span></button>
      <button class="dl-btn sec wide" type="button" data-act="menu">${ico("back", 22, 2.6)}<span class="he">חזרה</span></button>
    </div>${credit()}</div>`;
  },
  wire() { D.pickAt = now(); }
};
function soloPick(row, v) {
  const c = D.soloCfg = D.soloCfg || soloCfg();
  if (row === "me") { c.av = avNorm(v) || c.av; if (c.npc === c.av) c.npc = 0; }
  else if (row === "npc") { v = +v; c.npc = v && v !== c.av ? v : 0; }
  else if (row === "diff" && NPC[v]) c.diff = v;
  qsa('.dl-avrow[data-row="me"] .dl-avs').forEach(b => { const on = +b.dataset.av === c.av; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  qsa('.dl-avrow[data-row="npc"] .dl-avs').forEach(b => { const i = +b.dataset.av, on = i === c.npc; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.disabled = !!i && i === c.av; });
  qsa(".dl-diff").forEach(b => { const on = b.dataset.d === c.diff; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
}
function soloGo() {
  const c = D.soloCfg = D.soloCfg || soloCfg();
  const n = qs("#dlSName"); c.name = cleanName(n ? n.value : c.name);
  soloStart({ av: c.av, npc: c.npc, diff: c.diff, name: c.name });
}
VIEWS.solgo = { html: () => `<div class="dl-phone dl-center"><div class="dl-card"><div class="dl-big he">מתכוננים לקרב…</div></div></div>` };
/* result screen */
VIEWS.solend = {
  html() {
    const m = H && H.matches[0]; if (!m) return `<div class="dl-phone"></div>`;
    const w = m.win, me = m.s[0], op = m.s[1], R = m.rn;
    const [t, cls, icon] = w === -1 ? ["תיקו!", "gold", "shield"] : w === 0 ? ["ניצחת!", "good", "trophy"] : ["הפסדת. בפעם הבאה!", "bad", "heart"];
    const side = (x, i) => `<div class="dl-sres${w === i ? " win" : ""}">${avImg(x.avatar || DEFAULT_AV, "dl-av", 128)}<b class="en">${esc(x.name)}</b>${heartsHTML(x.hp, H.set.hits, 18)}<span class="muted"><span class="he">תשובות נכונות:</span> <b class="en">${x.right || 0}/${R}</b></span></div>`;
    return `<div class="dl-phone dl-center"><div class="dl-card dl-solend">
      <div class="dl-big he ${cls}">${ico(icon, 40, 2.2)} ${t}</div>
      <p class="muted he"><span class="he">${WHY[m.why] || ""}</span> · <span class="he">יריב:</span> <span class="he">${NPC[H.npc.diff].he}</span></p>
      <div class="dl-sress">${side(me, 0)}<div class="dl-vs en">VS</div>${side(op, 1)}</div>
      <button class="dl-btn wide" type="button" data-act="soloagain">${ico("play", 24, 2.6)}<span class="he">עוד קרב</span></button>
      <button class="dl-btn sec wide" type="button" data-act="solosetup">${ico("users", 22)}<span class="he">החלפת יריב או רמה</span></button>
      <button class="dl-btn sec wide" type="button" data-act="tomaze">${ico("back", 22, 2.6)}<span class="he">חזרה למבוך</span></button>
    </div>${credit()}</div>`;
  }
};
/* bug-report button (demo): freeze a solo duel while the report window is open, then carry on with the same time left */
document.addEventListener("englishia-bugreport-pause", () => { try { if (H && H.solo && !H.pAt) { clearInterval(H.tickT); H.pAt = now(); } } catch (e) {} });
document.addEventListener("englishia-bugreport-resume", () => { try {
  if (!H || !H.solo || !H.pAt) return; const d = now() - H.pAt; H.pAt = 0;
  H.matches.forEach(m => { ["t0", "revAt", "doneAt"].forEach(k => { if (m[k]) m[k] += d; }); m.s.forEach(x => { if (x.botAt) x.botAt += d; }); });
  H.dirty = true; H.tickT = setInterval(hostTick, 100); hostSendAll();
} catch (e) {} });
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
      if (H && H.solo) { if (H.ph === "battle") confirmBox("לצאת מהדו-קרב?", "יציאה", () => { soloStop(); show("solo"); music("menu"); }); else { soloStop(); show("solo"); music("menu"); } }
      else if (H) {
        const n = [...H.players.values()].length;
        const go = () => { hostClose(); show("menu"); music("menu"); };
        if (n) confirmBox("לסגור את החדר לכולם?", "יציאה מהחדר", go); else go();
      }
      else if (P) confirmBox("לצאת מהמשחק?", "יציאה", () => { playerLeave(); setTimeout(() => show("menu"), 320); });
      else closeDuel();
      break;
    case "host": hostCreate(); D.view = ""; music("menu"); render(); break;
    case "tojoin": show("pjoin", D.view === "ppick" && !P ? { code: (D.arg || {}).code || "" } : {}); break;
    case "menu": show("menu"); break;
    case "leave": playerLeave(); setTimeout(() => show("menu"), 320); break;
    case "set": {
      const k = a.dataset.k; let v = a.dataset.v; if (k !== "mode" && k !== "level") v = +v;
      H.set[k] = v; LS.set("gm-duel-set", H.set);
      if (k === "teams") teamsApply();
      const box = qs("#dlc-" + k); if (box) box.innerHTML = chipsHTML(k);
      if (k === "level") { const tb = qs("#dlc-timer"); if (tb) tb.innerHTML = chipsHTML("timer"); H.deck = []; const t = qs("#dlTopics"); if (t) t.innerHTML = `<span class="he">הנושאים וסוגי השאלות לפי הבחירה בתפריט המבוך</span> · <span class="en">${deckSize(v)}</span> <span class="he">שאלות</span>`; }
      if (D.upd) D.upd(true);
      break;
    }
    case "tauto": teamAuto(); D.tsel = 0; H.dirty = true; hostSendAll(); refreshTeams(true); break;
    case "trand": teamRandom(); D.tsel = 0; H.dirty = true; hostSendAll(); refreshTeams(true); break;
    case "tpick": { const pid = +a.dataset.pid; D.tsel = D.tsel === pid ? 0 : pid; refreshTeams(true); break; }
    case "tdrop": { if (D.tsel && !D.drag) { const pid = D.tsel; D.tsel = 0; teamMove(pid, +a.dataset.team); refreshTeams(true); } break; }
    case "start": case "next": hostStartBattle(); break;
    case "final": if (koOn() && H.T && !H.T.champ) { const a = koAlive(); H.T.champ = a.length === 1 ? a[0] : null; } H.ph = "final"; H.dirty = true; music("victory"); render(); break;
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
    case "watchpick": if (P) { P.watchId = +a.dataset.mid; if (D.upd) D.upd(true); } break;
    case "solo": D.soloCfg = null; show("solo"); break;
    case "solome": case "solonpc": if (now() - (D.pickAt || 0) < 300) break; soloPick(act === "solome" ? "me" : "npc", a.dataset.av); SND.pick(); break;
    case "solodiff": soloPick("diff", a.dataset.d); SND.pick(); break;
    case "solostart": if (now() - (D.pickAt || 0) < 300) break; soloGo(); break;
    case "soloagain": soloAgain(); break;
    case "solosetup": soloStop(); D.soloCfg = null; show("solo"); music("menu"); break;
    case "tomaze": closeDuel(); break;
    case "pickav": if (now() - (D.pickAt || 0) < 350) break; pickSet(+a.dataset.av); SND.pick(); break;   // ignore the tap that opened this screen
    case "pickgo": if (now() - (D.pickAt || 0) < 350) break; pickGo(); break;
    case "changeav": if (!P) break; D.picking = true; D.pickAv = avNorm(P.avatar) || avNorm(P.st && P.st.me && P.st.me.avatar); D.vkey = ""; render(); break;
  }
}
function hostEndBattle() {
  if (!H) return;
  H.matches.forEach(m => { if (m.ph === "done") return; const a = m.s[0].hp, b = m.s[1].hp; hostFinish(m, a === b ? -1 : a > b ? 0 : 1, a === b ? "draw" : "hp"); });
  if (koOn() && H.T) { H.matches.forEach(m => koMatchDone(m)); H.dirty = true; koStageOver(); if (H.ph === "battle") { H.ph = "between"; H.T.nextAt = now() + KO_NEXT_MS; } render(); return; }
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
  el.innerHTML = `<div class="pn en${isAwayP(p) ? " dl-away" : ""}">${esc(p.name)}</div><dl>
      <dt class="he">מצב</dt><dd class="he">${!p.on ? "לא מחובר/ת" : isAwayP(p) ? "לא במסך (יצא/ה או מזער/ה)" : "מחובר/ת"}</dd>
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
  if (D.fp) try { fpFrame(D.fp(), t); } catch (e) { if (!D.fpErr) { D.fpErr = 1; console.warn(e); logEv("fperr", { e: String(e && e.message || e) }); } }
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

/* 2.7.6: tell the host when this phone leaves / minimizes the game, and send a heartbeat while it is open */
function playerAwaySend(v) { if (!P || !P.net) return; try { P.net.send({ t: "away", v: !!v }); } catch (e) {} }
function playerBeat() { if (!P || !P.net || !P.pid) return; try { P.net.send({ t: "away", v: !!document.hidden }); } catch (e) {} }
document.addEventListener("visibilitychange", () => playerAwaySend(document.hidden));
window.addEventListener("pagehide", () => playerAwaySend(true));
window.addEventListener("pageshow", () => playerAwaySend(!!document.hidden));
setInterval(playerBeat, 3000);
/* ---------- boot ---------- */
function boot() {
  const btn = document.getElementById("duelOpenBtn");
  if (btn) btn.addEventListener("click", () => { show("menu"); music("menu"); });
  const code = (URLP.get("duel") || "").replace(/\D/g, "");
  if (code.length === 6) show("pjoin", { code });
}
GMD.open = () => show("menu");
GMD.solo = (cfg) => { show("solo"); soloStart(Object.assign(soloCfg(), cfg || {})); };
Object.defineProperty(GMD, "host", { get() { return H ? { code: H.code, status: H.status, ph: H.ph, battle: H.battle, set: H.set, players: [...H.players.values()].map(p => ({ pid: p.pid, name: p.name, avatar: p.avatar, on: p.on, w: p.w, d: p.d, l: p.l, dealt: p.dealt, team: p.team })), teams: H.set.teams, tsplit: H.tsplit, tpts: H.tpts.slice(), queue: H.queue.slice(), focus: H.focus, matches: H.matches.map(m => ({ id: m.id, ph: m.ph, r: m.r, rn: m.rn, sd: m.sd, names: m.s.map(x => x.name), cids: m.s.map(x => x.cid), hp: m.s.map(x => x.hp), picks: m.s.map(x => x.pick), correct: m.q ? m.q.correct : -1, res: m.res, win: m.win, why: m.why, xt: m.xt, tm: m.s.map(x => x.team) })) } : null; } });
Object.defineProperty(GMD, "player", { get() { return P ? { pid: P.pid, name: P.name, code: P.code, status: P.status, st: P.st } : null; } });
Object.defineProperty(GMD, "view", { get() { return D.open ? curView() : ""; } });
GMD.forceRes = (mid, picks) => { if (!H) return; const m = H.matches.find(x => x.id === mid); if (!m || m.ph !== "q") return; m.s.forEach((x, i) => { x.pick = picks[i]; x.ms = 500 + i * 300; }); hostResolve(m); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
