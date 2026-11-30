/* Word Blast 1.1 - mini board for the projector: draws one player's board from the small state the phone sends
   (grid colours + the few word bubbles, cannon angle, loaded/next ball, the ball in flight, shots left). Never video.
   Units: one bubble = 1, x from the left wall of the grid, y from the top of the glass (same geometry as board.js).
   (c) 2026 Amir - Englishia - All rights reserved */
export const MCOLORS = ["red", "orange", "green", "teal", "blue", "violet"];
const RH = 0.866;
export function parseGrid(g) { return g ? String(g).split("/").map((r) => r.split("").map((ch) => (ch === "-" ? -1 : +ch))) : []; }
function rr(ctx, x, y, w, h, r) { r = Math.min(r, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
/* geometry of a state inside a W x H box */
export function miniGeom(s, W, H) {
  const cols = s.c || 6, py = s.py || 9, uw = cols + 0.4, uh = py + 1.3;
  const D = Math.min(W / uw, H / uh), bw = D * uw, bh = D * uh;
  const ox = (W - bw) / 2, oy = (H - bh) / 2;
  return { D, cols, py, ox, oy, bw, bh, mx: ox + 0.2 * D, top: oy + 0.1 * D };
}
export function drawMini(ctx, W, H, s, IMG, o = {}) {
  ctx.clearRect(0, 0, W, H);
  if (!s) return;
  const G = miniGeom(s, W, H), D = G.D, mx = G.mx, top = G.top, cols = G.cols;
  const shift = s.h || 0, odd = (r) => ((r + shift) & 1) === 1;
  const P = (r, c) => ({ x: mx + D / 2 + c * D + (odd(r) ? D / 2 : 0), y: top + D / 2 + r * RH * D });
  // glass
  const g = ctx.createLinearGradient(0, G.oy, 0, G.oy + G.bh);
  g.addColorStop(0, "rgba(120,110,255,.20)"); g.addColorStop(1, "rgba(40,20,120,.32)");
  rr(ctx, G.ox, G.oy, G.bw, G.bh, D * 0.35); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1, D * 0.04); ctx.strokeStyle = "rgba(175,200,255,.35)"; ctx.stroke();
  // flash (correct / wrong) around the glass
  if (o.flash && o.flash.age < 0.9) {
    ctx.save(); ctx.globalAlpha = 1 - o.flash.age / 0.9; ctx.lineWidth = Math.max(3, D * 0.14);
    ctx.strokeStyle = o.flash.kind === "ok" ? "#3dffa0" : "#ff4d6d"; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = D * 0.5;
    rr(ctx, G.ox, G.oy, G.bw, G.bh, D * 0.35); ctx.stroke(); ctx.restore();
  }
  // danger line
  const dy = top + (s.m || 8) * RH * D;
  ctx.save(); ctx.setLineDash([D * 0.16, D * 0.11]); ctx.strokeStyle = "rgba(255,95,150,.6)"; ctx.lineWidth = Math.max(1, D * 0.03);
  ctx.beginPath(); ctx.moveTo(mx, dy); ctx.lineTo(mx + cols * D, dy); ctx.stroke(); ctx.restore();
  // bubbles
  const rows = parseGrid(s.g);
  const ball = (x, y, d, ci) => { const im = IMG[`ball-${MCOLORS[ci]}-plain`]; if (im) ctx.drawImage(im, x - d / 2, y - d / 2, d, d); else { ctx.fillStyle = ["#ff4d5e", "#ff9a1f", "#2fd06b", "#1fd6c8", "#3d7bff", "#9b5cff"][ci] || "#888"; ctx.beginPath(); ctx.arc(x, y, d / 2, 0, 7); ctx.fill(); } };
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) { const v = rows[r][c]; if (v >= 0) { const p = P(r, c); ball(p.x, p.y, D * 0.98, v); } }
  // aim (dotted, with wall bounces) when no ball is flying
  if (!s.f && !s.d && o.aim !== false) {
    const px = mx + cols * D / 2, py = top + G.py * D, sp = D * 0.25, minX = mx + D / 2, maxX = mx + cols * D - D / 2;
    let x = px, y = py, vx = Math.sin(s.a || 0) * sp, vy = -Math.cos(s.a || 0) * sp, n = 0;
    ctx.fillStyle = "rgba(191,239,255,.85)";
    for (let i = 0; i < 400; i++) {
      x += vx; y += vy;
      if (x < minX) { x = 2 * minX - x; vx = -vx; } else if (x > maxX) { x = 2 * maxX - x; vx = -vx; }
      if (y <= top + D / 2) break;
      const r0 = Math.round((y - top - D / 2) / (RH * D)); let hit = false;
      for (let r = Math.max(0, r0 - 1); r <= Math.min(rows.length - 1, r0 + 1) && !hit; r++) for (let c = 0; c < rows[r].length; c++) { if (rows[r][c] < 0) continue; const q = P(r, c); if (Math.hypot(q.x - x, q.y - y) < D * 0.84) { hit = true; break; } }
      if (hit) break;
      if (++n % 2 === 0 && n > 3) { ctx.beginPath(); ctx.arc(x, y, Math.max(1, D * 0.06), 0, 7); ctx.fill(); }
    }
  }
  // word bubbles
  for (const w of s.w || []) {
    const [r, c, word, st] = w, p = P(r, c);
    if (st) { ctx.save(); ctx.strokeStyle = st === 2 ? "#ff4d6d" : st === 3 ? "#ffe680" : "#3dffa0"; ctx.lineWidth = Math.max(2, D * 0.08); ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = D * 0.3; ctx.beginPath(); ctx.arc(p.x, p.y, D * 0.56, 0, 7); ctx.stroke(); ctx.restore(); }
    if (o.words && D >= 24) {
      let fs = D * 0.27; ctx.font = `600 ${fs}px Fredoka, Heebo, sans-serif`;
      let tw = ctx.measureText(word).width; const inner = D * 1.6;
      if (tw > inner) { fs *= inner / tw; ctx.font = `600 ${fs}px Fredoka, Heebo, sans-serif`; tw = ctx.measureText(word).width; }
      const lw = Math.max(D * 0.86, tw + D * 0.14), lh = Math.max(D * 0.36, fs * 1.3);
      let x = p.x; const lo = mx + lw / 2, hi = mx + cols * D - lw / 2; if (lw > D && lo < hi) x = Math.max(lo, Math.min(hi, x));
      rr(ctx, x - lw / 2, p.y - lh / 2, lw, lh, lh * 0.45); ctx.fillStyle = st === 2 ? "#ffe6eb" : st ? "#e2ffec" : "#fff"; ctx.fill();
      ctx.fillStyle = st === 2 ? "#a3162a" : st ? "#0b6a33" : "#1b1446"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(word, x, p.y + fs * 0.04);
    } else { rr(ctx, p.x - D * 0.34, p.y - D * 0.13, D * 0.68, D * 0.26, D * 0.13); ctx.fillStyle = st === 2 ? "#ffd3db" : "#fff"; ctx.fill(); }
  }
  // cannon
  const px = mx + cols * D / 2, py = top + G.py * D, k = (D * 0.8) / 168;
  const base = IMG["shooter-base"], barrel = IMG["shooter-barrel"];
  if (barrel) { ctx.save(); ctx.translate(px, py); ctx.rotate(s.a || 0); ctx.drawImage(barrel, -120 * k, -375 * k, 240 * k, 480 * k); ctx.restore(); }
  if (base) ctx.drawImage(base, px - 300 * k, py - 195 * k, 600 * k, 450 * k);
  if (s.l >= 0 && !(s.f)) ball(px, py, D, s.l);
  if (o.words && s.n >= 0) { ball(px + D * 1.55, py + D * 0.55, D * 0.55, s.n); }
  if (s.s != null) {
    const cy = py + D * 0.92, cr = D * 0.36; ctx.fillStyle = "rgba(10,8,40,.8)"; ctx.beginPath(); ctx.arc(px, cy, cr, 0, 7); ctx.fill();
    ctx.strokeStyle = s.s <= 5 ? "#ff5a78" : "#39e1ff"; ctx.lineWidth = Math.max(1.5, cr * 0.14); ctx.beginPath(); ctx.arc(px, cy, cr * 0.84, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, s.sm ? s.s / s.sm : 1))); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `700 ${cr * 0.8}px Fredoka, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(s.s), px, cy + cr * 0.04);
  }
  // the ball in flight
  if (s.f) ball(mx + s.f[0] * D, top + s.f[1] * D, D * 0.98, s.f[2]);
  // finished: dim the board
  if (s.d) { ctx.fillStyle = "rgba(10,6,40,.45)"; rr(ctx, G.ox, G.oy, G.bw, G.bh, D * 0.35); ctx.fill(); }
}
