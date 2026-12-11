/* ============================================================================
 * iso.js — Isometric pixel OFFICE view for Publisher Tycoon
 * ----------------------------------------------------------------------------
 * Low spec: plain canvas 2D, no framework. The static floor + walls are
 * pre-rendered ONCE per office tier to an offscreen canvas; every frame only
 * blits that layer and redraws the furniture + characters (sprites), which
 * happens only when game state changes (renderAll), never in a rAF loop.
 *
 * Classic 2:1 isometric: a 64x32 diamond tile grid. The room grows as the
 * player upgrades the office (semi-basement -> co-work -> loft -> tower).
 * Depth = painter's algorithm by the sprite's foot (screen-Y).
 *
 * Color-blind-safe: tiles/walls read by LUMINANCE + outline strokes, never by
 * hue alone. The owner is color-blind, so edges are drawn, not just tinted.
 * ==========================================================================*/
"use strict";

/* ---- iso constants ---- */
const ISO = {
  TW: 64,            // tile width  (diamond)
  TH: 32,            // tile height (2:1)
  WALL_H: 74,        // back-wall height in px
  CW: 760,           // canvas logical width
  CH: 500            // canvas logical height
};

/* Per-sprite display scale. Source art is large (char ~473x793); we shrink so
 * a character stands ~1.4 tile-widths tall (90px) next to a 64px tile. */
const SPRITE = {
  boss:      { file: "char_boss.png",      scale: 0.12 },
  marketer:  { file: "char_marketer.png",  scale: 0.12 },
  appraiser: { file: "char_appraiser.png", scale: 0.12 },
  desk:      { file: "desk.png",           scale: 0.13 },
  chair:     { file: "chair.png",          scale: 0.115 },
  monitor:   { file: "monitor.png",        scale: 0.10 },
  /* REAL seated art (2026-12-10): a genuine "sitting in an office chair, facing
   * the monitor, hands typing" sprite per role — replaces the old trick of
   * clipping the STANDING sprite at the desk line (see SEATED comment below).
   * Each PNG already contains its own chair (legs tucked/under, feet visible),
   * so these are drawn standalone, not stacked with chair.png/desk.png. */
  boss_sit:      { file: "char_boss_sit.png",      scale: 0.14 },
  marketer_sit:  { file: "char_marketer_sit.png",  scale: 0.095 },
  appraiser_sit: { file: "char_appraiser_sit.png", scale: 0.126 }
};
/* STAFF are ordinary rank-and-file workers — all use the casual young "marketer"
 * sprite (headphones + hoodie), told apart by per-person palette tints. The
 * distinguished older "appraiser"/vest look is NOT used for staff (it reads as a
 * boss); the boss alone keeps the executive look. Low-spec: no new art. */
const ROLE_SPRITE = { marketer:"marketer", appraiser:"appraiser", ops:"marketer", qa:"marketer", cm:"marketer" };
const ART_BASE = "art/sprites/";
const FOOT_MARGIN = 20;   // every PNG: foot anchor is 20px up from the bottom edge

/* ---- SEATED workers ---------------------------------------------------------
 * 2026-12-10: real seated art now exists (SPRITE.*_sit, see above) — a genuine
 * "sitting in an office chair, legs bent, facing the monitor, hands typing"
 * sprite per role, with its own chair baked in. drawCharLayer() draws that
 * sprite directly at the seat tile, no chair.png/desk.png stacked underneath it
 * and no clipping, because the real art is already correctly proportioned and
 * already shows the person sitting down — not a standing figure sliced off.
 *
 * The OLD trick below is kept ONLY as a fallback for any role that somehow has
 * no matching *_sit art (so nothing breaks / goes blank): with just a STANDING
 * sprite, "a person working at a computer" was faked so the worker stayed
 * clearly VISIBLE (not a head behind a box):
 *   1. SIT TO THE SIDE — the worker sits SEAT_SIDE px LEFT of the monitor (which
 *      is shifted MON_SIDE px right and drawn a bit smaller/lower), so their head,
 *      shoulders and chest read BESIDE the screen, not hidden behind it.
 *   2. SEAT HEIGHT — sunk only enough that head+shoulders+chest clear the desk
 *      top (SEAT_ABOVE), then CLIPPED at the desk line so the lap/legs never show
 *      (the desk, drawn IN FRONT, hides the seam).
 *   3. CHAIR behind them (raised CHAIR_RISE) so its back peeks up behind the sitter.
 * Net (fallback only): "a person sitting at a desk, working at a computer", head
 * bobbing. The boss keeps seat 0 (the clickable monitor). */
const SEAT_SIDE  = 7;     // a seated worker sits this far to the LEFT of their monitor
const SEAT_ABOVE = 28;    // px of the worker (head + shoulders + chest) rising above the desk line
const CHAIR_RISE = 15;    // px the occupied chair rises so its back peeks behind the sitter
const CHAIR_EMPTY = 2;    // an EMPTY desk's chair sits normally, tucked behind the desk
const MON_SIDE   = 16;    // the monitor sits to the RIGHT so it peeks past the sitter's shoulder
const MON_SHRINK = 0.78;  // monitor drawn smaller so it frames the worker, never covers them
const MON_DROP   = 2;     // monitor top peeks around shoulder height (behind the person)

/* Room size + capacity per office tier (index into OFFICES in data.js).
 * cols x rows of floor tiles. Capacity drives how many desks we draw — plus ONE
 * more for the owner's own desk (see getLayout's deskCount), so cols are sized
 * to fit `capacity+1` desks under genWorkstations' packing, not just `capacity`
 * (tier 2 already had a spare slot; 0/1/3 were exactly full and needed +2 cols). */
const ROOMS = [
  { cols: 6,  rows: 4 },   // 0 Bedroom / semi-basement (cramped)
  { cols: 10, rows: 4 },   // 1 Co-work Hotdesk
  { cols: 8,  rows: 7 },   // 2 Studio Loft
  { cols: 14, rows: 7 }    // 3 Publisher Tower
];

/* ---- sprite loading ---- */
const IMGS = {};
let imgsReady = false, imgsLoaded = 0, imgsTotal = 0;
function loadSprites(){
  const keys = Object.keys(SPRITE);
  imgsTotal = keys.length;
  keys.forEach(k=>{
    const im = new Image();
    im.onload = ()=>{ imgsLoaded++; if(imgsLoaded>=imgsTotal){ imgsReady = true; } renderIso(); };
    im.onerror = ()=>{ imgsLoaded++; renderIso(); };
    im.src = ART_BASE + SPRITE[k].file;
    IMGS[k] = im;
  });
}

/* ---- per-office layout cache (geometry + prerendered static layer) ---- */
const layoutCache = {};   // officeIdx -> { cols,rows, originX,originY, ws:[], staticCv }

/* Build the workstation list: desks in back rows (j=1, j=4, ...), characters
 * standing one tile in FRONT (j+1) so they're fully visible over the desk.
 * We produce exactly `cap` workstations; ROOMS are sized to fit them. */
function genWorkstations(cols, rows, cap){
  const ws = [];
  for(let j=1; j<rows-1 && ws.length<cap; j+=3){
    for(let i=1; i<cols && ws.length<cap; i+=2){
      // the worker sits ON the desk tile (seat == desk); drawn sunk + behind the
      // desk by the character layer so it reads as sitting at the monitor.
      ws.push({ desk:[i,j], seat:[i, j] });
    }
  }
  return ws;
}

function getLayout(officeIdx){
  if(layoutCache[officeIdx]) return layoutCache[officeIdx];
  const room = ROOMS[officeIdx] || ROOMS[ROOMS.length-1];
  const cols = room.cols, rows = room.rows;
  const cap = (typeof OFFICES!=="undefined" && OFFICES[officeIdx]) ? OFFICES[officeIdx].capacity : cols;
  // Desks drawn = capacity + 1: `capacity` is the STAFF hiring cap (see game.js
  // staffCap()/office().capacity, untouched), but the OWNER also sits at a desk
  // in this same room, so one extra desk is needed or the last hired staffer has
  // nowhere to render. This `deskCount` is purely a rendering value — it never
  // flows back into hiring or concurrent-title-launch limits.
  const deskCount = cap + 1;

  // centre the floor diamond horizontally; leave head/wall room vertically
  const centerSkew = ((cols-1) - (rows-1)) / 2 * (ISO.TW/2);
  const originX = Math.round(ISO.CW/2 - centerSkew);
  const floorH = (cols + rows - 2) * (ISO.TH/2);
  const originY = Math.round(Math.max(ISO.WALL_H + 64, (ISO.CH - floorH)/2));

  const lay = { cols, rows, originX, originY, ws: genWorkstations(cols, rows, deskCount), staticCv:null };
  lay.staticCv = buildStatic(lay);
  layoutCache[officeIdx] = lay;
  return lay;
}

/* tile (i,j) -> screen centre (foot plane) */
function tileCenter(lay, i, j){
  return { x: lay.originX + (i - j)*(ISO.TW/2),
           y: lay.originY + (i + j)*(ISO.TH/2) };
}

/* ---- the boss's MONITOR: its on-screen box, so the player can click it to
 * open the DESK COMPUTER. Padded generously so it's easy to hit on mobile. ---- */
let isoMonitorHover = false;
function isoBossMonitorRect(){
  if(typeof S==="undefined" || !S) return null;
  const lay = getLayout(S.office|0);
  const w0 = lay.ws && lay.ws[0]; if(!w0) return null;
  const foot = tileCenter(lay, w0.desk[0], w0.desk[1]);
  const deskOffY = IMGS.desk && IMGS.desk.naturalHeight ? IMGS.desk.naturalHeight*SPRITE.desk.scale*0.42 : 18;
  const b = monitorBox(foot, deskOffY);                 // same box the monitor is actually drawn in
  const pad = 16;   // easy-click padding (covers the desk + monitor cluster)
  return { x: b.x-pad, y: b.y-pad, w: b.w+pad*2, h: b.h+pad*2, cx: b.cx, cy: b.y+b.h/2 };
}

/* ---- pre-render the static floor + two back walls (once per tier) ---- */
function buildStatic(lay){
  const cv = document.createElement("canvas");
  cv.width = ISO.CW; cv.height = ISO.CH;
  const c = cv.getContext("2d");
  const { cols, rows } = lay;
  const hw = ISO.TW/2, hh = ISO.TH/2;

  // floor-boundary corners (warm dim basement palette)
  const N = { x: lay.originX,                     y: lay.originY - hh };                 // back
  const E = { x: lay.originX + (cols-1)*hw + hw,  y: lay.originY + (cols-1)*hh };        // right
  const W = { x: lay.originX - (rows-1)*hw - hw,  y: lay.originY + (rows-1)*hh };        // left
  const S = { x: lay.originX + (cols-1-(rows-1))*hw, y: lay.originY + (cols-1+rows-1)*hh }; // front

  const SLAB = 12;   // floor-slab (foundation lip) depth

  // NOTE: the FRONT floor edges are the building's CUT-AWAY cross-section (that's
  // why we can see into the room), so nothing grows there — it's a plain slab.
  // All landscaping lives OUTSIDE, seen through the window(s). See drawWindow().

  // --- back walls as solid BLOCKS: front face + receding top slab + end-cap, so
  //     they read thick at the top, at their ends, AND where they meet (apex) ---
  const capR = {x: 9, y:-5}, capL = {x:-9, y:-5};
  // back-right wall (lit cream/wood — harmonises with the cream UI, catches window light)
  wallQuad(c, N, E, ISO.WALL_H, "#cdb184", "#ddc79b", "#4a3620", capR, "#b2956a");
  // back-left wall (shaded — darker by LUMINANCE, not hue, for the CB owner)
  wallQuad(c, N, W, ISO.WALL_H, "#b89a6e", "#c7ac80", "#3f2d18", capL, "#9c7f55");
  // join the two top slabs cleanly at the apex corner (no flat/missing seam)
  wallApexCap(c, N, ISO.WALL_H, capR, capL, "#ddc79b", "#4a3620");

  // windows punched into BOTH back walls — this is where the landscaping lives,
  // clearly OUTSIDE beyond the glass (garden, trees, hills, sky). Wall thickness
  // is untouched (windows sit on the face, drawn after the blocks).
  drawWindow(c, N, W, ISO.WALL_H, [0.26, 0.62]);   // left wall
  drawWindow(c, N, E, ISO.WALL_H, [0.38, 0.74]);   // right wall

  // --- FLOOR THICKNESS: a vertical slab under the two FRONT edges so the room
  //     reads as a raised floor, not a flat diamond (lighter right / darker left) ---
  floorSlab(c, E, S, SLAB, "#8a6b47", "#9c7b52");
  floorSlab(c, W, S, SLAB, "#795d3d", "#8a6a47");

  // --- floor tiles: concrete / old lino, checker by luminance + stroked edges ---
  for(let j=0;j<rows;j++){
    for(let i=0;i<cols;i++){
      const p = tileCenter(lay, i, j);
      c.beginPath();
      c.moveTo(p.x,       p.y - hh);
      c.lineTo(p.x + hw,  p.y);
      c.lineTo(p.x,       p.y + hh);
      c.lineTo(p.x - hw,  p.y);
      c.closePath();
      const light = (i + j) % 2 === 0;
      c.fillStyle = light ? "#bb9c6c" : "#ac8c5e";   // warm wood floor, harmonises with cream UI
      c.fill();
      // faint stain blotch for texture
      if(((i*7 + j*13) % 5) === 0){
        c.fillStyle = "rgba(40,30,20,0.12)";
        c.beginPath();
        c.ellipse(p.x + (i%3-1)*8, p.y + (j%2)*4, 10, 5, 0, 0, Math.PI*2);
        c.fill();
      }
      c.strokeStyle = "rgba(255,248,232,0.14)";       // light edge = readable seam
      c.lineWidth = 1;
      c.stroke();
    }
  }
  // --- soft WINDOW-LIGHT patches cast onto the floor (warm sun pools under each
  //     back window). Cheap: a couple of low-alpha diamonds blended over the tiles,
  //     clipped to the floor so they never spill past the room edge. ---
  c.save();
  c.beginPath(); c.moveTo(N.x,N.y); c.lineTo(E.x,E.y); c.lineTo(S.x,S.y); c.lineTo(W.x,W.y); c.closePath(); c.clip();
  const lightPool = (i, j, rad, a)=>{
    const p = tileCenter(lay, i, j);
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
    g.addColorStop(0, "rgba(255,244,206,"+a+")");
    g.addColorStop(1, "rgba(255,244,206,0)");
    c.fillStyle = g;
    c.save(); c.translate(p.x, p.y); c.scale(1, ISO.TH/ISO.TW); c.translate(-p.x, -p.y);
    c.beginPath(); c.arc(p.x, p.y, rad, 0, Math.PI*2); c.fill(); c.restore();
  };
  // right-wall window pool (front-right area) + left-wall window pool (front-left)
  lightPool(Math.min(cols-1, cols-2), Math.min(rows-1, 2), ISO.TW*1.5, 0.30);
  lightPool(1, Math.min(rows-1, 2), ISO.TW*1.3, 0.24);
  c.restore();

  // crisp outline around the whole floor
  c.strokeStyle = "rgba(0,0,0,0.5)";
  c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(N.x,N.y); c.lineTo(E.x,E.y); c.lineTo(S.x,S.y); c.lineTo(W.x,W.y); c.closePath(); c.stroke();

  return cv;
}

/* small tree for the OUTSIDE scene (through the glass): trunk + foliage lobes */
function sceneTree(c, x, y, sc){
  sc = sc || 1;
  c.fillStyle = "#6b4a2a"; c.fillRect(x-1.5*sc, y-9*sc, 3*sc, 10*sc);
  const blobs = [[0,-14,8],[-5,-10,6],[5,-10,6],[0,-18,6]];
  c.fillStyle = "#38602a"; blobs.forEach(([ox,oy,r])=>{ c.beginPath(); c.arc(x+ox*sc,y+oy*sc,(r+1)*sc,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#5f9340"; blobs.forEach(([ox,oy,r])=>{ c.beginPath(); c.arc(x+ox*sc,y+oy*sc,r*sc,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#79b357"; c.beginPath(); c.arc(x-2*sc, y-16*sc, 3.4*sc, 0, Math.PI*2); c.fill();
}
/* small bush + tiny flower for the OUTSIDE scene */
function sceneBush(c, x, y, r){
  const lobes = [[-r*0.7,0,r*0.75],[r*0.7,0,r*0.75],[0,-r*0.55,r]];
  c.fillStyle = "#355a26"; lobes.forEach(([ox,oy,rr])=>{ c.beginPath(); c.arc(x+ox,y+oy,rr+1,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#5f9340"; lobes.forEach(([ox,oy,rr])=>{ c.beginPath(); c.arc(x+ox,y+oy,rr,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#79b357"; c.beginPath(); c.arc(x, y - r*0.6, r*0.45, 0, Math.PI*2); c.fill();
}
function sceneFlower(c, x, y, col){
  c.fillStyle = col;
  [[0,-2.4],[-2.2,-0.6],[2.2,-0.6],[-1.4,1.4],[1.4,1.4]].forEach(([ox,oy])=>{ c.beginPath(); c.arc(x+ox,y+oy,1.5,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#f3e06a"; c.beginPath(); c.arc(x, y, 1, 0, Math.PI*2); c.fill();
}

/* a vertical floor-thickness slab under a FRONT floor edge P1->P2 */
function floorSlab(c, P1, P2, slab, face, top){
  c.fillStyle = face;
  c.beginPath();
  c.moveTo(P1.x, P1.y); c.lineTo(P2.x, P2.y);
  c.lineTo(P2.x, P2.y+slab); c.lineTo(P1.x, P1.y+slab); c.closePath(); c.fill();
  c.fillStyle = top;                               // lit top lip of the slab
  c.beginPath();
  c.moveTo(P1.x, P1.y); c.lineTo(P2.x, P2.y);
  c.lineTo(P2.x, P2.y+2); c.lineTo(P1.x, P1.y+2); c.closePath(); c.fill();
  c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.2;   // dark base shadow line
  c.beginPath(); c.moveTo(P1.x, P1.y+slab); c.lineTo(P2.x, P2.y+slab); c.stroke();
}

/* a slanted back wall as a SOLID BLOCK: front face (A->B raised by h), a top slab
 * that recedes by capVec, and an END-CAP cross-section at the far end B so the
 * wall shows real thickness where it terminates (not a paper-thin card). */
function wallQuad(c, A, B, h, face, top, line, capVec, endFace){
  c.fillStyle = face;
  c.beginPath();
  c.moveTo(A.x, A.y); c.lineTo(B.x, B.y);
  c.lineTo(B.x, B.y - h); c.lineTo(A.x, A.y - h);
  c.closePath(); c.fill();
  const A2 = { x:A.x, y:A.y - h }, B2 = { x:B.x, y:B.y - h };
  // END-CAP at the far end B — the wall's cross-section (its thickness), so the
  // terminating end reads as a solid block, not an infinitely-thin edge.
  if(capVec && endFace){
    c.fillStyle = endFace;
    c.beginPath();
    c.moveTo(B.x, B.y); c.lineTo(B2.x, B2.y);
    c.lineTo(B2.x + capVec.x, B2.y + capVec.y); c.lineTo(B.x + capVec.x, B.y + capVec.y);
    c.closePath(); c.fill();
    c.strokeStyle = line; c.lineWidth = 1.2; c.stroke();
  }
  // TOP SLAB — the wall's top surface, a thin parallelogram receding outward
  if(capVec){
    c.fillStyle = top;
    c.beginPath();
    c.moveTo(A2.x, A2.y); c.lineTo(B2.x, B2.y);
    c.lineTo(B2.x + capVec.x, B2.y + capVec.y); c.lineTo(A2.x + capVec.x, A2.y + capVec.y);
    c.closePath(); c.fill();
    c.strokeStyle = line; c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(A2.x + capVec.x, A2.y + capVec.y); c.lineTo(B2.x + capVec.x, B2.y + capVec.y); c.stroke();
  } else {
    c.fillStyle = top;
    c.beginPath();
    c.moveTo(A2.x, A2.y); c.lineTo(B2.x, B2.y);
    c.lineTo(B2.x, B2.y + 6); c.lineTo(A2.x, A2.y + 6); c.closePath(); c.fill();
  }
  // outline the corner edges + the top-front edge so the block reads crisply
  c.strokeStyle = line; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(A.x,A.y); c.lineTo(A2.x,A2.y); c.stroke();
  c.beginPath(); c.moveTo(B.x,B.y); c.lineTo(B2.x,B2.y); c.stroke();
  c.beginPath(); c.moveTo(A2.x,A2.y); c.lineTo(B2.x,B2.y); c.stroke();
}

/* fill the APEX wedge where the two back-wall top slabs meet, so their thickness
 * joins cleanly at the top corner instead of leaving a flat/missing seam. */
function wallApexCap(c, N, h, capR, capL, top, line){
  const N2 = { x:N.x, y:N.y - h };
  c.fillStyle = top;
  c.beginPath();
  c.moveTo(N2.x, N2.y);
  c.lineTo(N2.x + capR.x, N2.y + capR.y);
  c.lineTo(N2.x + capL.x, N2.y + capL.y);
  c.closePath(); c.fill();
  c.strokeStyle = line; c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(N2.x + capR.x, N2.y + capR.y); c.lineTo(N2.x, N2.y);
  c.lineTo(N2.x + capL.x, N2.y + capL.y); c.stroke();
}

/* a window on the slanted wall from A toward B — this is where the LANDSCAPING
 * lives: a proper OUTSIDE scene beyond the glass (sky, clouds, distant hills, a
 * garden with trees, bushes and flowers), then the frame + mullions. Bigger than
 * before so the scenery reads. `span`=[t0,t1] sets its horizontal extent. */
function drawWindow(c, A, B, h, span){
  const dx = B.x - A.x, dy = B.y - A.y;
  const pt = (t, up)=>({ x: A.x + dx*t, y: A.y + dy*t - up });
  const t0 = (span?span[0]:0.26), t1 = (span?span[1]:0.62), h0 = h*0.36, h1 = h*0.86;
  const a = pt(t0,h0), b = pt(t1,h0), cc = pt(t1,h1), d = pt(t0,h1); // a:LL b:LR cc:UR d:UL
  const minX = Math.min(a.x,b.x,cc.x,d.x), maxX = Math.max(a.x,b.x,cc.x,d.x);
  const minY = Math.min(cc.y,d.y),         maxY = Math.max(a.y,b.y);
  const wdt = maxX-minX, hgt = maxY-minY;
  const X = f => minX + wdt*f, Y = f => minY + hgt*f;

  // clip to the glass and paint the outside scene
  c.save();
  c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(b.x,b.y); c.lineTo(cc.x,cc.y); c.lineTo(d.x,d.y); c.closePath(); c.clip();
  // sky (bright at top, warm toward the horizon)
  const g = c.createLinearGradient(0, minY, 0, maxY);
  g.addColorStop(0, "#bcd8ec"); g.addColorStop(0.62, "#d9e9f3"); g.addColorStop(1, "#eaf1e5");
  c.fillStyle = g; c.fillRect(minX-3, minY-3, wdt+6, hgt+6);
  // soft sun glow, top corner
  const sun = c.createRadialGradient(X(0.82), Y(0.16), 0, X(0.82), Y(0.16), wdt*0.3);
  sun.addColorStop(0, "rgba(255,249,224,0.8)"); sun.addColorStop(1, "rgba(255,249,224,0)");
  c.fillStyle = sun; c.fillRect(minX, minY, wdt, hgt*0.6);
  // a few clouds
  const cloud=(fx,fy,fr,al)=>{ c.fillStyle="rgba(255,255,255,"+al+")";
    const x=X(fx),y=Y(fy),r=wdt*fr;
    [[0,0,r],[r*0.9,r*0.25,r*0.8],[-r*0.9,r*0.25,r*0.72]].forEach(([ox,oy,rr])=>{ c.beginPath(); c.arc(x+ox,y+oy,rr,0,Math.PI*2); c.fill(); }); };
  cloud(0.60,0.20,0.12,0.92); cloud(0.22,0.34,0.08,0.78); cloud(0.46,0.42,0.06,0.62);
  // distant rolling hills (lighter/bluer = far; luminance cue, not colour alone)
  c.fillStyle = "#a7c097"; c.beginPath(); c.ellipse(X(0.26), Y(0.60), wdt*0.46, hgt*0.20, 0, 0, Math.PI*2); c.fill();
  c.fillStyle = "#95b386"; c.beginPath(); c.ellipse(X(0.72), Y(0.62), wdt*0.46, hgt*0.19, 0, 0, Math.PI*2); c.fill();
  c.fillStyle = "#86a978"; c.beginPath(); c.ellipse(X(0.50), Y(0.70), wdt*0.40, hgt*0.17, 0, 0, Math.PI*2); c.fill();
  // green near-field garden
  const gY = Y(0.66);
  c.fillStyle = "#6f9a4e"; c.fillRect(minX-3, gY, wdt+6, (maxY-gY)+6);
  c.fillStyle = "#7fac58"; c.fillRect(minX-3, gY, wdt+6, hgt*0.05);     // lit grass line
  // garden: trees, bushes, flowers (clearly OUTSIDE, beyond the glass)
  sceneTree(c, X(0.22), Y(0.80), 0.9);
  sceneTree(c, X(0.82), Y(0.86), 0.75);
  sceneBush(c, X(0.50), Y(0.86), wdt*0.055);
  sceneBush(c, X(0.66), Y(0.80), wdt*0.045);
  sceneFlower(c, X(0.36), Y(0.84), "#d8562f");
  sceneFlower(c, X(0.44), Y(0.90), "#e8b43c");
  sceneFlower(c, X(0.58), Y(0.92), "#c84fa0");
  sceneFlower(c, X(0.72), Y(0.90), "#d8562f");
  c.restore();

  // frame + mullions (over the view)
  c.strokeStyle = "#1c160f"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(b.x,b.y); c.lineTo(cc.x,cc.y); c.lineTo(d.x,d.y); c.closePath(); c.stroke();
  const mv0 = pt((t0+t1)/2, h0), mv1 = pt((t0+t1)/2, h1);
  c.beginPath(); c.moveTo(mv0.x,mv0.y); c.lineTo(mv1.x,mv1.y); c.stroke();
  const mh0 = pt(t0,(h0+h1)/2), mh1 = pt(t1,(h0+h1)/2);
  c.beginPath(); c.moveTo(mh0.x,mh0.y); c.lineTo(mh1.x,mh1.y); c.stroke();
}

/* ---- draw one sprite anchored by its foot (centre-x, 20px up from bottom) ---- */
function drawSprite(c, key, foot, offY){
  const im = IMGS[key]; if(!im || !im.naturalWidth) return;
  const s = SPRITE[key].scale;
  const w = im.naturalWidth * s, hh = im.naturalHeight * s;
  const dx = foot.x - w/2;
  const dy = foot.y - (im.naturalHeight - FOOT_MARGIN)*s - (offY||0);
  c.drawImage(im, dx, dy, w, hh);
}

/* ---- the desk MONITOR, drawn in code (replaces the beige-CRT sprite) --------
 * A slightly more modern, slimmer flat-panel: thin dark bezel, a lit screen with
 * a faint UI/glow and one warm accent, on a clean little stand. Kept SUBTLE and
 * in-theme (hard pixel edges, warm woods, no glossy ultra-modern look).
 * CRUCIAL: it occupies the SAME bounding box as the old monitor sprite (same top,
 * no wider/taller), so the seated head-peek composition is unchanged — and being
 * a flat panel it actually reveals a touch more of the person at the sides. */
function monitorBox(foot, offY){
  const im = IMGS.monitor, s = SPRITE.monitor.scale * MON_SHRINK;
  const natW = (im && im.naturalWidth)  ? im.naturalWidth  : 568;
  const natH = (im && im.naturalHeight) ? im.naturalHeight : 517;
  const w = natW*s, h = natH*s;
  const cx = foot.x + MON_SIDE;                         // sits to the RIGHT; the worker sits left
  return { x: cx - w/2, y: foot.y - (natH - FOOT_MARGIN)*s - (offY||0) + MON_DROP, w, h, cx };
}
function drawMonitor(c, foot, offY){
  const { x, y, w, h, cx } = monitorBox(foot, offY);
  // --- clean stand: slim neck + a flat base (sits on the desk) ---
  c.fillStyle = "#5c4c38"; c.beginPath(); c.ellipse(cx, y+h*0.90, w*0.22, h*0.07, 0, 0, Math.PI*2); c.fill();
  c.fillStyle = "#6c5a42"; c.fillRect(cx - w*0.05, y+h*0.66, w*0.10, h*0.26);
  c.strokeStyle = "#2b2016"; c.lineWidth = 1; c.strokeRect(cx - w*0.05, y+h*0.66, w*0.10, h*0.26);
  // --- flat panel: slim dark bezel ---
  const pw = w*0.94, ph = h*0.74, px = cx - pw/2, py = y;
  c.fillStyle = "#241c13"; c.fillRect(px, py, pw, ph);
  c.fillStyle = "#463a2a"; c.fillRect(px, py, pw, 1.5);                 // lit top bezel edge
  // --- lit screen (soft "powered" display, cohesive with the blue monitor glow) ---
  const sx = px + pw*0.07, sy = py + ph*0.10, sw = pw*0.86, sh = ph*0.80;
  const g = c.createLinearGradient(0, sy, 0, sy+sh);
  g.addColorStop(0, "#cfe7ef"); g.addColorStop(1, "#9ec4d4");
  c.fillStyle = g; c.fillRect(sx, sy, sw, sh);
  c.fillStyle = "rgba(255,255,255,0.33)"; c.fillRect(sx, sy, sw, sh*0.14);   // top glow sheen
  // faint UI: one warm accent bar + a few text-ish lines (subtle)
  c.fillStyle = "rgba(200,101,12,0.55)"; c.fillRect(sx+sw*0.10, sy+sh*0.16, sw*0.24, 2.5);
  c.fillStyle = "rgba(43,32,22,0.22)";
  c.fillRect(sx+sw*0.10, sy+sh*0.36, sw*0.60, 1.5);
  c.fillRect(sx+sw*0.10, sy+sh*0.54, sw*0.44, 1.5);
  c.fillRect(sx+sw*0.10, sy+sh*0.72, sw*0.52, 1.5);
  // crisp outlines (shape cue, color-blind safe)
  c.strokeStyle = "rgba(15,11,6,0.65)"; c.lineWidth = 1;
  c.strokeRect(sx-0.5, sy-0.5, sw+1, sh+1);                              // screen inset
  c.strokeStyle = "#0f0b06"; c.strokeRect(px+0.5, py+0.5, pw-1, ph-1);   // bezel
}

/* ============================================================================
 * WELFARE AMENITIES in the room — a code-drawn iso object for every perk the
 * player has INSTALLED. Reads the SAME owned state as the 복지 tab (S.amenities,
 * an array of ids), so buying one makes it appear on the next renderAll and it
 * persists through the existing save. No new PNG art. Warm pixel style,
 * color-blind-safe (every object reads by SHAPE + a dark outline + a light/dark
 * face for luminance, never by colour alone). FLOOR objects (plant, water
 * cooler, coffee machine, rest couch, arcade cabinet, snack bar) go into the
 * base furniture layer and are painter-sorted with the desks; WALL units (AC,
 * speaker) mount high on the two back walls, behind the furniture. All static:
 * drawn only on a game-state change, never in the rAF loop — zero ongoing cost.
 * ==========================================================================*/
function ownedAmenities(){
  return (typeof S!=="undefined" && S && Array.isArray(S.amenities)) ? S.amenities : [];
}
/* the room's three back corners in screen space (same formulas as buildStatic) */
function roomCorners(lay){
  const hw = ISO.TW/2, hh = ISO.TH/2;
  return {
    N: { x: lay.originX,                        y: lay.originY - hh },
    E: { x: lay.originX + (lay.cols-1)*hw + hw,  y: lay.originY + (lay.cols-1)*hh },
    W: { x: lay.originX - (lay.rows-1)*hw - hw,  y: lay.originY + (lay.rows-1)*hh }
  };
}
/* a point along a back wall A→B, raised `up` px (for wall-mounted units) */
function wallPoint(A, B, t, up){ return { x: A.x + (B.x-A.x)*t, y: A.y + (B.y-A.y)*t - up }; }

/* push a drawable for every installed FLOOR amenity. Each amenity has an ordered
 * list of candidate tiles along the room's EDGES / corners (never a desk tile,
 * never the front cut-edge row, never a walk-target); the first free+unused one
 * wins, so small offices simply place fewer (what fits) and big offices spread
 * them out. Depth: pushed with y=foot.y so they sort with the desks and occlude
 * correctly (edge/back placement means a worker only ever occludes them from in
 * front, which is the desired read). */
function pushFloorAmenities(c, draw, lay){
  const owned = ownedAmenities(); if(!owned.length) return;
  const { cols, rows } = lay;
  const deskSet = new Set(lay.ws.map(w=> w.desk[0]+","+w.desk[1]));
  const used = new Set();
  const ok = (i,j)=> i>=0 && i<cols && j>=0 && j<rows-1 && !deskSet.has(i+","+j) && !used.has(i+","+j);
  // zones that stay VISIBLE (never behind a seated worker): the left edge column,
  // the right edge column's non-desk rows, and the two back corners. Objects are
  // spread across them — a lounge down the left, games/snacks on the right — and
  // only fall back to interior back-row tiles in a tight office.
  const cand = {
    plant:  [[0, rows-2],[0,2],[2,0],[cols-1,2]],      // left edge, front
    couch:  [[0, rows-3],[0,2],[0, rows-2],[2,0]],     // left edge, mid (behind the plant)
    water:  [[0,2],[0,1],[0,0],[cols-1,2]],            // left edge, back
    coffee: [[cols-1,0],[2,0],[0,0],[4,0]],            // back-right corner
    snack:  [[cols-1,2],[cols-1, rows-3],[cols-1,0],[2,0]], // right edge, back/mid
    arcade: [[cols-1, rows-2],[cols-1,2],[cols-1,0],[4,0]]  // right edge, front
  };
  const drawer = { plant:drawPlant, water:drawWaterCooler, couch:drawCouch,
                   coffee:drawCoffee, arcade:drawArcade, snack:drawSnack };
  // stable placement order (so an already-placed object doesn't move when another
  // is bought): earlier ids get first pick of their preferred spots.
  ["plant","water","couch","coffee","arcade","snack"].forEach(id=>{
    if(owned.indexOf(id) < 0) return;
    const list = cand[id], fn = drawer[id]; if(!list || !fn) return;
    let tile = null;
    for(const t of list){ if(ok(t[0],t[1])){ tile = t; break; } }
    if(!tile) return;                                   // tight office → place what fits
    used.add(tile[0]+","+tile[1]);
    const foot = tileCenter(lay, tile[0], tile[1]);
    draw.push({ y: foot.y, render: ()=> fn(c, foot) });
  });
}
/* wall-mounted units (drawn behind the furniture, on the back walls) */
function drawWallAmenities(c, lay){
  const owned = ownedAmenities(); if(!owned.length) return;
  const { N, E, W } = roomCorners(lay);
  if(owned.indexOf("ac") >= 0)      drawAC(c, wallPoint(N, E, 0.84, ISO.WALL_H*0.60));
  if(owned.indexOf("speaker") >= 0) drawSpeaker(c, wallPoint(N, W, 0.80, ISO.WALL_H*0.50));
}

/* ---- the eight objects, each anchored at its tile foot (bottom-centre) ---- */
function drawPlant(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.18);
  c.fillStyle = "#b56a36";                                    // terracotta pot
  c.beginPath(); c.moveTo(x-7,y-11); c.lineTo(x+7,y-11); c.lineTo(x+5,y-1); c.lineTo(x-5,y-1); c.closePath(); c.fill();
  c.fillStyle = "#cf8a4f"; c.fillRect(x-8,y-13,16,3);         // lit rim
  c.strokeStyle = "#3a2214"; c.lineWidth = 1;
  c.beginPath(); c.moveTo(x-7,y-11); c.lineTo(x+7,y-11); c.lineTo(x+5,y-1); c.lineTo(x-5,y-1); c.closePath(); c.stroke();
  c.strokeRect(x-8,y-13,16,3);
  const lob = [[0,-20,8],[-6,-16,6],[6,-16,6],[0,-25,6]];     // foliage: dark then light (luminance cue)
  c.fillStyle = "#2f6329"; lob.forEach(([ox,oy,r])=>{ c.beginPath(); c.arc(x+ox,y+oy,r+1,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#54913f"; lob.forEach(([ox,oy,r])=>{ c.beginPath(); c.arc(x+ox,y+oy,r,0,Math.PI*2); c.fill(); });
  c.fillStyle = "#73b257"; c.beginPath(); c.arc(x-2,y-23,3,0,Math.PI*2); c.fill();
  c.strokeStyle = "rgba(20,40,16,0.5)"; c.lineWidth = 1;
  c.beginPath(); c.arc(x,y-20,9,0,Math.PI*2); c.stroke();
}
function drawWaterCooler(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.17);
  c.fillStyle = "#d8d3c5"; c.fillRect(x-7,y-16,14,15);        // cabinet
  c.fillStyle = "#c2bcab"; c.fillRect(x+3,y-16,4,15);         // right shade face
  c.strokeStyle = "#2b2318"; c.lineWidth = 1; c.strokeRect(x-7,y-16,14,15);
  c.fillStyle = "#8fa0a6"; c.fillRect(x-2,y-9,4,3);           // spout
  c.fillStyle = "#b7b0a0"; c.fillRect(x-4,y-4,8,2);           // drip tray
  c.strokeRect(x-4,y-4,8,2);
  c.fillStyle = "rgba(90,170,205,0.85)";                      // blue bottle
  c.beginPath(); c.moveTo(x-6,y-16); c.lineTo(x+6,y-16); c.lineTo(x+5,y-26); c.lineTo(x-5,y-26); c.closePath(); c.fill();
  c.fillStyle = "rgba(150,210,230,0.9)"; c.fillRect(x-2,y-30,4,5);  // neck
  c.strokeStyle = "#2b4a55"; c.lineWidth = 1;
  c.beginPath(); c.moveTo(x-6,y-16); c.lineTo(x+6,y-16); c.lineTo(x+5,y-26); c.lineTo(x-5,y-26); c.closePath(); c.stroke();
  c.strokeRect(x-2,y-30,4,5);
  c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(x-4,y-25,2,8);  // sheen
}
function drawCoffee(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.16);
  c.fillStyle = "#463a2a"; c.fillRect(x-8,y-18,16,17);        // machine body
  c.fillStyle = "#352b1e"; c.fillRect(x+4,y-18,4,17);         // right shade
  c.fillStyle = "#5a4a36"; c.fillRect(x-8,y-18,16,3);         // lit top
  c.strokeStyle = "#1c140b"; c.lineWidth = 1; c.strokeRect(x-8,y-18,16,17);
  c.fillStyle = "#c8650c"; c.fillRect(x-5,y-15,3,2);          // warm accent button
  c.fillStyle = "#2a211a"; c.fillRect(x-6,y-10,12,4);         // dispenser recess
  c.fillStyle = "#efe7d6"; c.fillRect(x-2,y-6,5,4);           // cup
  c.strokeStyle = "#2b2016"; c.strokeRect(x-2,y-6,5,4);
  c.strokeStyle = "rgba(255,255,255,0.3)"; c.beginPath(); c.moveTo(x+0.5,y-7); c.lineTo(x+0.5,y-11); c.stroke(); // steam
}
function drawCouch(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.2);
  const base = "#c08a3e", dark = "#9c6e2e", light = "#d6a658";
  c.fillStyle = dark;  c.fillRect(x-11,y-7,22,6);             // seat front
  c.fillStyle = base;  c.fillRect(x-11,y-10,22,3);            // seat top
  c.fillStyle = base;  c.fillRect(x-11,y-16,22,7);            // backrest
  c.fillStyle = light; c.fillRect(x-11,y-16,22,2);            // lit back top
  c.fillStyle = dark;  c.fillRect(x-13,y-13,3,12); c.fillRect(x+10,y-13,3,12);  // armrests
  c.fillStyle = light; c.fillRect(x-13,y-13,3,2);  c.fillRect(x+10,y-13,3,2);
  c.strokeStyle = "#5a3e18"; c.lineWidth = 1;
  c.beginPath(); c.moveTo(x,y-10); c.lineTo(x,y-1); c.stroke();  // cushion seam
  c.strokeRect(x-13,y-16,26,15);
}
function drawArcade(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.18);
  const body = "#3a2f4a", dark = "#2a2238", accent = "#c8650c";
  c.fillStyle = body; c.fillRect(x-8,y-30,16,29);             // cabinet
  c.fillStyle = dark; c.fillRect(x+4,y-30,4,29);              // right shade
  c.strokeStyle = "#140f1e"; c.lineWidth = 1; c.strokeRect(x-8,y-30,16,29);
  c.fillStyle = accent; c.fillRect(x-8,y-30,16,4); c.strokeRect(x-8,y-30,16,4);  // marquee
  const g = c.createLinearGradient(0,y-26,0,y-16); g.addColorStop(0,"#cfe7ef"); g.addColorStop(1,"#6fa8c8");
  c.fillStyle = g; c.fillRect(x-6,y-25,12,9);                 // lit screen
  c.strokeStyle = "rgba(15,11,6,0.6)"; c.strokeRect(x-6,y-25,12,9);
  c.fillStyle = "#50415f"; c.fillRect(x-7,y-14,14,4);         // control panel
  c.fillStyle = "#e8b43c"; c.beginPath(); c.arc(x-3,y-12,1.3,0,Math.PI*2); c.fill();  // buttons
  c.fillStyle = "#d8562f"; c.beginPath(); c.arc(x+2,y-12,1.3,0,Math.PI*2); c.fill();
}
function drawSnack(c, foot){
  const x = foot.x, y = foot.y;
  groundShadow(c, foot, 0.18);
  c.fillStyle = "#6c5a42"; c.fillRect(x-11,y-12,22,11);       // counter body
  c.fillStyle = "#5a4a36"; c.fillRect(x+5,y-12,6,11);         // right shade
  c.fillStyle = "#86795f"; c.fillRect(x-11,y-14,22,3);        // lit countertop
  c.strokeStyle = "#2b2016"; c.lineWidth = 1; c.strokeRect(x-11,y-14,22,13);
  c.fillStyle = "#d8562f"; c.fillRect(x-9,y-18,5,4); c.strokeRect(x-9,y-18,5,4);  // snack packs
  c.fillStyle = "#e8b43c"; c.fillRect(x-2,y-18,5,4); c.strokeRect(x-2,y-18,5,4);
  c.fillStyle = "#5f9340"; c.beginPath(); c.arc(x+7,y-16,2.5,0,Math.PI*2); c.fill(); c.stroke();  // fruit
  c.strokeStyle = "rgba(43,32,22,0.5)"; c.beginPath(); c.moveTo(x-11,y-7); c.lineTo(x+11,y-7); c.stroke();
}
function drawAC(c, p){
  const x = p.x, y = p.y;
  c.fillStyle = "#eceae0"; c.fillRect(x-13,y-5,26,10);        // wall unit
  c.fillStyle = "#d7d4c7"; c.fillRect(x-13,y+1,26,4);         // vent housing shade
  c.strokeStyle = "#5a5346"; c.lineWidth = 1; c.strokeRect(x-13,y-5,26,10);
  c.strokeStyle = "rgba(90,83,70,0.6)";                       // louvers
  for(let i=0;i<3;i++){ c.beginPath(); c.moveTo(x-11,y+1+i*1.3); c.lineTo(x+11,y+1+i*1.3); c.stroke(); }
  c.fillStyle = "#4a90b8"; c.beginPath(); c.arc(x+9,y-2,1.4,0,Math.PI*2); c.fill();  // cool indicator
}
function drawSpeaker(c, p){
  const x = p.x, y = p.y;
  c.fillStyle = "#3a2f24"; c.fillRect(x-6,y-9,12,18);         // speaker box
  c.fillStyle = "#2a2018"; c.fillRect(x+2,y-9,4,18);          // right shade
  c.fillStyle = "#4a3c2c"; c.fillRect(x-6,y-9,12,2);          // lit top
  c.strokeStyle = "#160f08"; c.lineWidth = 1; c.strokeRect(x-6,y-9,12,18);
  c.fillStyle = "#8a7a60"; c.beginPath(); c.arc(x-1,y-4,3,0,Math.PI*2); c.fill();   // cones
  c.strokeStyle = "#160f08"; c.beginPath(); c.arc(x-1,y-4,3,0,Math.PI*2); c.stroke();
  c.fillStyle = "#6b5c45"; c.beginPath(); c.arc(x-1,y+4,2,0,Math.PI*2); c.fill();
  c.strokeStyle = "#160f08"; c.beginPath(); c.arc(x-1,y+4,2,0,Math.PI*2); c.stroke();
  c.fillStyle = "#c8650c"; c.font = "9px system-ui,'Apple Color Emoji','Segoe UI Emoji',sans-serif";
  c.textAlign = "center"; c.textBaseline = "alphabetic";
  c.fillText("♪", x+10, y-6);                            // ♪ warm accent note
}

/* ---- VIEW zoom: fill ~75-80% of the canvas with the room at an INTEGER pixel
 * zoom (1x/2x/3x), centred on the room's bounding box. Small offices zoom to 2x
 * (so the cramped starter room reads big and crisp); large offices stay 1x and
 * are simply re-centred so no tier leaves the bottom third empty. The whole room
 * is drawn in logical coords and this transform scales+centres it; pointer
 * hit-testing undoes the transform (see wireMonitorClick). ---- */
let isoView = { z:1, tx:0, ty:0 };
function computeView(lay){
  const hw = ISO.TW/2, hh = ISO.TH/2;
  const N = { x: lay.originX,                        y: lay.originY - hh };
  const E = { x: lay.originX + (lay.cols-1)*hw + hw,  y: lay.originY + (lay.cols-1)*hh };
  const W = { x: lay.originX - (lay.rows-1)*hw - hw,  y: lay.originY + (lay.rows-1)*hh };
  const Sp= { x: lay.originX + (lay.cols-1-(lay.rows-1))*hw, y: lay.originY + (lay.cols-1+lay.rows-1)*hh };
  const minX = W.x-12, maxX = E.x+12, minY = N.y-ISO.WALL_H-14, maxY = Sp.y+16;
  const roomW = maxX-minX, roomH = maxY-minY;
  // largest integer zoom that still fits the canvas (small starter office → 2x)
  let z = Math.floor(Math.min(ISO.CW*0.985/roomW, ISO.CH*0.98/roomH));
  z = Math.max(1, Math.min(3, isFinite(z)?z:1));
  const cx = (minX+maxX)/2, cy = (minY+maxY)/2;
  return { z, tx: ISO.CW/2 - cx*z, ty: ISO.CH/2 - cy*z };
}

/* ---- the live render: blit static layer, then furniture + characters ---- */
function renderIso(){
  if(typeof document === "undefined") return;
  const cv = document.getElementById("iso-canvas");
  if(!cv || typeof cv.getContext !== "function" || typeof cv.width !== "number") return;
  if(typeof S === "undefined" || !S) return;

  const lay = getLayout(S.office|0);
  isoView = computeView(lay);
  const c = cv.getContext("2d");
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,ISO.CW,ISO.CH);
  c.setTransform(isoView.z,0,0,isoView.z, isoView.tx, isoView.ty);
  c.imageSmoothingEnabled = false;   // crisp nearest-neighbour pixel scaling for the room
  if(lay.staticCv) c.drawImage(lay.staticCv, 0, 0);
  c.imageSmoothingEnabled = true;    // sprites are downscaled; smoothing reads cleaner

  // installed WALL welfare units (AC / speaker) sit on the back walls, behind
  // all the furniture — draw them right after the wall blit.
  drawWallAmenities(c, lay);

  // Only the STATIC office is drawn here (floor/walls blit + furniture), and only
  // on a game-state change. The living characters are drawn on a separate overlay
  // canvas by a single rAF loop (see below) so this heavy pass never runs per-frame.
  const present = currentPresent();

  // collect furniture drawables, sort by foot screen-Y (painter's algorithm).
  // OCCUPIED desks are skipped here: the character layer draws their whole
  // station (chair → seated worker → desk → monitor) so the desk can occlude the
  // worker's legs and they read as seated. Empty desks are drawn statically here.
  const draw = [];
  const deskOffY = IMGS.desk && IMGS.desk.naturalHeight ? IMGS.desk.naturalHeight*SPRITE.desk.scale*0.42 : 18;
  lay.ws.forEach((w, k)=>{
    if(k < present.length) return;   // someone sits here → the char layer owns it
    const dFoot = tileCenter(lay, w.desk[0], w.desk[1]);
    draw.push({ key:"chair",   foot:dFoot, offY:CHAIR_EMPTY, y:dFoot.y - 0.2 });  // empty chair, tucked in
    draw.push({ key:"desk",    foot:dFoot, offY:0,        y:dFoot.y });
    draw.push({ key:"monitor", foot:dFoot, offY:deskOffY, y:dFoot.y + 0.1 });  // sits ON the desk
  });
  // installed FLOOR welfare objects, painter-sorted in with the desks
  pushFloorAmenities(c, draw, lay);
  draw.sort((a,b)=> a.y - b.y);
  draw.forEach(d=> d.render ? d.render()
                            : (d.key==="monitor" ? drawMonitor(c, d.foot, d.offY)
                                                 : drawSprite(c, d.key, d.foot, d.offY)));
  c.setTransform(1,0,0,1,0,0);   // leave the context clean for the next pass

  // caption overlay (localised): office name · capacity used/cap · heads present
  const cap = document.getElementById("iso-caption");
  if(cap && typeof OFFICES!=="undefined"){
    const o = OFFICES[S.office] || {};
    const used = S.titles ? S.titles.length : 0;
    const Tf = (typeof T==="function") ? T : (k=>k);
    const oName = (typeof L==="function") ? L(o,"name") : (o.name||"");
    cap.textContent = `${oName||""} · ${Tf("capacity")} ${used}/${o.capacity||0} · 👥 ${present.length}`;
  }

  // (re)start / refresh the character animation layer
  isoStartAnim();
}

/* who is physically in the office: boss always at desk 0; hired staff fill the
 * next desks in roster order. Returns objects so the char layer can show each
 * one's sprite + resting state. */
function currentPresent(){
  const present = [{ boss:true, sprite:"boss" }];
  if(S && Array.isArray(S.roster)){
    S.roster.forEach(s=>{
      present.push({ boss:false, sprite: ROLE_SPRITE[s.role]||"marketer",
                     role:s.role, resting:!!s.resting, id:s.id });
    });
  }
  return present;
}

/* ============================================================================
 * LIVING CHARACTER LAYER — one rAF loop, overlay canvas only.
 * ----------------------------------------------------------------------------
 * Perf budget: clears + redraws ONLY the <=3 character sprites on screen plus a
 * couple of cheap glow/dust blobs. The static floor/walls/furniture live on the
 * base canvas and are NEVER touched here. The loop pauses when the Office tab is
 * hidden or the page is backgrounded, and does not run at all under
 * prefers-reduced-motion (characters are then drawn once, still).
 * ==========================================================================*/
const ANIM = { raf:null, running:false, reduce:false, inited:false };
const reactState = {};            // sprite key -> { kind, emoji, until(ms) }
let _charCtx = null;

/* ---- STAFF VARIETY: cheap palette-swap tints over the existing sprites -------
 * A per-staff translucent wash (cached per sprite+colour) makes the team look
 * varied — different shirt/hair tones — without any new art. The boss keeps the
 * original look (the player's avatar). CB-safe: variety is one cue among the
 * role-shape differences, never the only signal. */
const STAFF_TINTS = [ null,
  "rgba(70,120,190,0.26)", "rgba(150,90,170,0.26)", "rgba(40,150,120,0.26)",
  "rgba(205,120,55,0.24)", "rgba(190,80,110,0.24)", "rgba(95,145,70,0.26)",
  "rgba(120,120,130,0.22)" ];
const tintCache = {};             // `${key}|${color}` -> offscreen tinted canvas
function tintedSprite(key, color){
  const im = IMGS[key]; if(!im || !im.naturalWidth) return im;
  const ck = key+"|"+color;
  if(tintCache[ck]) return tintCache[ck];
  const oc = document.createElement("canvas");
  oc.width = im.naturalWidth; oc.height = im.naturalHeight;
  const o = oc.getContext("2d");
  o.drawImage(im, 0, 0);
  o.globalCompositeOperation = "source-atop";   // tint ONLY the sprite's pixels
  o.fillStyle = color; o.fillRect(0, 0, oc.width, oc.height);
  o.globalCompositeOperation = "source-over";
  tintCache[ck] = oc;
  return oc;
}
function tintFor(who, k){
  if(who.boss) return null;
  const id = who.id || ("k"+k);
  let h = 0; for(let i=0;i<id.length;i++) h = (h*31 + id.charCodeAt(i)) >>> 0;
  return STAFF_TINTS[h % STAFF_TINTS.length];
}

/* ---- ROLE BADGES: small SHAPE icons on top of the tint -----------------------
 * marketer/ops/qa/cm all reuse the exact same "marketer" sprite art and are told
 * apart above only by STAFF_TINTS — a very faint (0.22-0.26 alpha) colour wash.
 * With several hired at once that reads as near-identical "clones", and the
 * owner is color-blind, so colour alone is never an acceptable ID cue (see the
 * tile/wall comment at the top of this file). Same design language as the
 * rooftop game's ally markers (shape-coded, not colour-coded): a tiny vector
 * badge drawn near the shoulder. The tint stays — this is an ADDITIONAL cue,
 * not a replacement. boss/appraiser already have dedicated art and need none. */
const ROLE_BADGE = { marketer:"megaphone", ops:"gear", qa:"magnifier", cm:"chat" };
function drawBadgeShape(ctx, kind, x, y){
  const r = 6.4;                                  // backing plate radius
  ctx.save();
  ctx.fillStyle = "rgba(255,250,238,0.94)";        // light plate: icon reads over any tint/sprite colour
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(28,20,12,0.8)"; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.stroke();

  ctx.fillStyle = "#241c13"; ctx.strokeStyle = "#241c13";
  ctx.lineWidth = 1.1; ctx.lineJoin = "round"; ctx.lineCap = "round";

  if(kind === "megaphone"){                        // marketer: bell + sound arcs
    ctx.beginPath();
    ctx.moveTo(x-3.6, y-1.5); ctx.lineTo(x-3.6, y+1.5);
    ctx.lineTo(x+0.6, y+3.1); ctx.lineTo(x+0.6, y-3.1);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x-4.6, y-0.9, 1.2, 1.8);           // grip
    ctx.beginPath(); ctx.arc(x+2.0, y, 1.5, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(x+3.1, y, 2.6, -0.75, 0.75); ctx.stroke();
  } else if(kind === "gear"){                       // ops: toothed gear
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI*2); ctx.fill();
    for(let i=0;i<6;i++){
      const a = i/6*Math.PI*2, tx = x+Math.cos(a)*3.1, ty = y+Math.sin(a)*3.1;
      ctx.save(); ctx.translate(tx,ty); ctx.rotate(a);
      ctx.fillRect(-0.8,-1.0,1.6,2.0);
      ctx.restore();
    }
    ctx.fillStyle = "rgba(255,250,238,0.94)";
    ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI*2); ctx.fill();   // centre hole
  } else if(kind === "magnifier"){                  // qa: lens + handle
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(x-0.9, y-0.9, 2.3, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+0.8, y+0.8); ctx.lineTo(x+3.1, y+3.1); ctx.stroke();
  } else if(kind === "chat"){                       // cm: speech bubble + tail
    const w=6.8, h=4.6, bx=x-w/2, by=y-h/2-0.4, rr=1.1;
    ctx.beginPath();
    if(ctx.roundRect) ctx.roundRect(bx, by, w, h, rr); else ctx.rect(bx, by, w, h);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x-1.8, by+h); ctx.lineTo(x-3.0, by+h+2.0); ctx.lineTo(x-0.4, by+h);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/* badge screen position: anchored off the same foot+offY the sprite itself is
 * drawn at (see drawPersonSprite), so it tracks sitting/walking/bobbing without
 * ever drifting off the character. Sits at shoulder height, upper-left. */
function drawRoleBadge(ctx, role, drawKey, foot, offY){
  const kind = ROLE_BADGE[role]; if(!kind) return;               // boss/appraiser: no badge
  const im = IMGS[drawKey]; if(!im || !im.naturalWidth) return;
  const hpx = (im.naturalHeight - FOOT_MARGIN)*SPRITE[drawKey].scale;
  const bx = foot.x - 9, by = foot.y - (offY||0) - hpx*0.78;
  drawBadgeShape(ctx, kind, bx, by);
}

/* ---- MOVEMENT: a tiny per-character state machine (왔다갔다) -----------------
 * Default is seated+working. Occasionally (staggered, randomised) one stands,
 * walks out to a hangout spot and back over a couple of seconds, then sits again.
 * Walkers are depth-sorted on their own foot so they never pop in front of
 * desks/walls, and keep a ground shadow (no floating). */
const walkState = {};             // key -> { mode:"sit"|"walk", next, startAt, dur, from, to }
function walkKeyFor(who, k){ return who.boss ? "boss" : (who.id || ("k"+k)); }
function pickWalkTarget(lay, seatFoot){
  const cols = lay.cols, rows = lay.rows;
  const spots = [
    tileCenter(lay, Math.max(1, cols>>1), rows-1),            // front-centre (water-cooler)
    tileCenter(lay, 1, rows-1),                              // front-left
    tileCenter(lay, Math.max(1,cols-1), rows-1),             // front-right
    tileCenter(lay, Math.max(1,cols>>1), Math.max(1,rows>>1)) // centre aisle
  ];
  // keep only spots that are a real trip from the seat, then pick one at random
  const real = spots.filter(sp => Math.hypot(sp.x-seatFoot.x, sp.y-seatFoot.y) > 28);
  const pool = real.length ? real : spots;
  return pool[(Math.random()*pool.length)|0];
}
function updateWalk(key, seatFoot, lay, t, allowMove){
  let st = walkState[key];
  if(!st){ st = walkState[key] = { mode:"sit", next: t + 2500 + Math.random()*11000 }; }
  if(st.mode === "sit"){
    if(allowMove && t >= st.next){
      st.mode = "walk"; st.startAt = t; st.dur = 2200 + Math.random()*1800;
      st.from = { x:seatFoot.x, y:seatFoot.y }; st.to = pickWalkTarget(lay, seatFoot);
    }
  } else {                                   // walking → sit again when the trip ends
    if((t - st.startAt) >= st.dur){ st.mode = "sit"; st.next = t + 6000 + Math.random()*13000; }
  }
  return st;
}
/* a soft ground shadow at a foot point (anti-float cue for seated AND walking) */
function groundShadow(ctx, foot, alpha){
  ctx.save(); ctx.fillStyle = "rgba(0,0,0,"+alpha+")";
  ctx.beginPath(); ctx.ellipse(foot.x, foot.y - 2, ISO.TW*0.40, ISO.TH*0.40, 0, 0, Math.PI*2);
  ctx.fill(); ctx.restore();
}
/* draw a (optionally tinted) character sprite anchored by its foot; when
 * clipBottom is given the sprite is clipped to above it (seated: hide the legs). */
function drawPersonSprite(ctx, key, foot, offY, tint, clipBottom){
  const base = IMGS[key]; if(!base || !base.naturalWidth) return;
  const img = tint ? tintedSprite(key, tint) : base;
  const s = SPRITE[key].scale, w = base.naturalWidth*s, hgt = base.naturalHeight*s;
  const dx = foot.x - w/2;
  const dy = foot.y - (base.naturalHeight - FOOT_MARGIN)*s - (offY||0);
  if(clipBottom == null){ ctx.drawImage(img, dx, dy, w, hgt); return; }
  if(clipBottom <= dy) return;               // fully below the clip line → nothing shows
  ctx.save();
  ctx.beginPath(); ctx.rect(dx-3, dy-6, w+6, clipBottom-(dy-6)); ctx.clip();
  ctx.drawImage(img, dx, dy, w, hgt);
  ctx.restore();
}

function nowMs(){ return (typeof performance!=="undefined" && performance.now) ? performance.now() : Date.now(); }

function getCharCtx(){
  if(_charCtx) return _charCtx;
  if(typeof document==="undefined") return null;
  const cv = document.getElementById("iso-chars");
  if(!cv || typeof cv.getContext!=="function" || typeof cv.width!=="number") return null;
  _charCtx = cv.getContext("2d");
  _charCtx.imageSmoothingEnabled = true;
  return _charCtx;
}

function officeTabVisible(){
  if(typeof document==="undefined") return true;
  const el = document.getElementById("tab-office");
  if(!el || !el.style) return true;
  return el.style.display !== "none";
}

/* Public: game.js calls this on events. kind "happy"|"sad", optional emoji. */
function isoReact(kind, emoji){
  const k = (kind==="sad") ? "sad" : "happy";
  reactState.boss = { kind:k, emoji: emoji || (k==="happy" ? "❗" : "💢"), until: nowMs() + 1100 };
  isoStartAnim();
}

function isoStartAnim(){
  if(!ANIM.inited) initAnimEnv();
  const ctx = getCharCtx(); if(!ctx) return;
  if(ANIM.reduce){ drawCharLayer(ctx, nowMs()); return; }   // one static frame, no loop
  if(ANIM.running) return;
  if(!officeTabVisible() || (typeof document!=="undefined" && document.hidden)){
    drawCharLayer(ctx, nowMs()); return;                    // draw once, stay paused
  }
  ANIM.running = true;
  ANIM.raf = (typeof requestAnimationFrame!=="undefined")
    ? requestAnimationFrame(animFrame) : null;
}

function animFrame(ts){
  ANIM.raf = null;
  const ctx = getCharCtx();
  if(!ctx || typeof S==="undefined" || !S){ ANIM.running=false; return; }
  if(!officeTabVisible() || (typeof document!=="undefined" && document.hidden)){
    ANIM.running = false; return;                           // pause when off-screen
  }
  drawCharLayer(ctx, ts || nowMs());
  if(ANIM.running && typeof requestAnimationFrame!=="undefined"){
    ANIM.raf = requestAnimationFrame(animFrame);
  }
}

/* draw the <=3 present characters with idle bob + reactions, plus cheap ambient */
function drawCharLayer(ctx, t){
  if(typeof S==="undefined" || !S) return;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,ISO.CW,ISO.CH);
  const lay = getLayout(S.office|0);
  isoView = computeView(lay);
  ctx.setTransform(isoView.z,0,0,isoView.z, isoView.tx, isoView.ty);
  ctx.imageSmoothingEnabled = true;
  const present = currentPresent();
  const tsec = t/1000;
  const deskOffY = IMGS.desk && IMGS.desk.naturalHeight ? IMGS.desk.naturalHeight*SPRITE.desk.scale*0.42 : 18;

  // --- ambient: faint flickering monitor glow (one additive blob per desk) ---
  if(!ANIM.reduce){
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    lay.ws.forEach((w,k)=>{
      const d = tileCenter(lay, w.desk[0], w.desk[1]);
      const gx = d.x, gy = d.y - deskOffY - 4;
      const a = 0.11 + 0.05*Math.sin(tsec*3 + k*1.7) + 0.02*Math.sin(tsec*11 + k);
      const g = ctx.createRadialGradient(gx,gy,0,gx,gy,24);
      g.addColorStop(0, "rgba(130,185,230,"+Math.max(0,a).toFixed(3)+")");
      g.addColorStop(1, "rgba(130,185,230,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(gx,gy,24,0,Math.PI*2); ctx.fill();
    });
    ctx.restore();
  }

  // the desk's TOP height above the foot — the seated worker is sunk only enough
  // that the desk hides their lap, so their head + shoulders + chest stay visible.
  const deskTopY = (IMGS.desk && IMGS.desk.naturalHeight)
    ? (IMGS.desk.naturalHeight - FOOT_MARGIN)*SPRITE.desk.scale : 48;

  // Build a painter-sorted list of drawables: one STATION bundle per occupied desk
  // (furniture + the SEATED worker when they're at their desk) and, for anyone
  // currently WALKING, a standalone standing figure sorted on its own foot — so
  // walkers never pop in front of desks/walls and keep correct depth.
  const drawables = [];
  present.forEach((who, k)=>{
    const w = lay.ws[k]; if(!w) return;
    const seatFoot = tileCenter(lay, w.desk[0], w.desk[1]);
    const key = who.sprite, im = IMGS[key];
    const resting = !who.boss && who.resting;
    const tint = tintFor(who, k);
    const phase = k * 2.1;
    // movement: seated by default; occasionally up and about (never while resting)
    const st = updateWalk(walkKeyFor(who,k), seatFoot, lay, t, !ANIM.reduce && !resting);
    const walking = st.mode === "walk";

    // ---- STATION bundle ----------------------------------------------------
    // With real seated art (sitKey below) the sprite already IS "a person
    // sitting at a desk, chair included" — so we just draw it at the seat tile,
    // plus the monitor beside it (kept for the boss's clickable "open PC" spot
    // and for the ambient screen-glow read). No separate chair.png/desk.png are
    // stacked under it and nothing is clipped; that whole trick (SEAT_SIDE,
    // CHAIR_RISE, SEAT_ABOVE, the desk-line clip) only runs as a FALLBACK for a
    // role with no *_sit art yet, so nothing silently breaks.
    const sitKey = key + "_sit";
    const hasSit = !!(IMGS[sitKey] && IMGS[sitKey].naturalWidth && SPRITE[sitKey]);
    drawables.push({ sortY: seatFoot.y, draw:()=>{
      const pFoot = hasSit ? seatFoot : { x: seatFoot.x - SEAT_SIDE, y: seatFoot.y };
      if(!hasSit){
        // FALLBACK: old clipped-standing-sprite trick (see SEATED comment above)
        drawSprite(ctx, "chair", walking ? seatFoot : pFoot, walking ? CHAIR_EMPTY : CHAIR_RISE);
      } else if(walking){
        // the seat is empty while this person is out walking — show a plain
        // tucked-in chair so the desk doesn't look abandoned/mid-air.
        drawSprite(ctx, "chair", seatFoot, CHAIR_EMPTY);
      }
      // ground shadow (anti-float kept), under the sitter's own foot
      if(!walking) groundShadow(ctx, pFoot, 0.22);
      // desk (fallback only — real *_sit art already shows its own worksurface/
      // chair, so a second desk.png behind it would just double up) + monitor
      // (kept for every seat: it's the boss's clickable "open PC" hotspot and
      // reads as the screen everyone's facing)
      if(!hasSit) drawSprite(ctx, "desk", seatFoot, 0);
      // NOTE: always the same deskOffY (not adjusted for hasSit) — isoBossMonitorRect()
      // computes the boss's clickable "open PC" box with this same deskOffY, so the
      // two must never drift apart or the click target stops matching what's drawn.
      drawMonitor(ctx, seatFoot, deskOffY);
      // the PERSON, front-most
      if(!walking){
        let offY = 0, emoji = null, emojiAlpha = 0;
        if(!hasSit){
          const standHead = (im && im.naturalHeight) ? (im.naturalHeight - FOOT_MARGIN)*SPRITE[key].scale : 80;
          offY = (deskTopY + SEAT_ABOVE) - standHead;       // seat so head→chest clear the desk line
        }
        if(!ANIM.reduce){
          offY += 0.9*(0.5+0.5*Math.sin(tsec*2.2 + phase));          // breathing bob
          if(!resting) offY += 0.8*(0.5+0.5*Math.sin(tsec*6.0 + phase)); // "typing" micro-bob
        }
        const rx = who.boss ? reactState.boss : null;       // only the boss reacts
        if(rx){
          const rem = (rx.until - t)/1100;
          if(rem <= 0){ delete reactState.boss; }
          else { emoji = rx.emoji; emojiAlpha = Math.min(1, rem*1.8);
            if(!ANIM.reduce){
              if(rx.kind==="happy") offY += Math.abs(Math.sin((1-rem)*Math.PI*3))*6*rem;
              else                  offY -= 3*rem; } }
        }
        ctx.save(); if(resting) ctx.globalAlpha = 0.5;
        const drawKey = hasSit ? sitKey : key;
        // fallback only: clip just below the desk's front line so the lap/legs
        // aren't drawn (seated); real *_sit art needs no clip, it's already seated.
        const clipBottom = hasSit ? null : (seatFoot.y - deskTopY + 16);
        drawPersonSprite(ctx, drawKey, pFoot, offY, tint, clipBottom);
        ctx.restore();
        drawRoleBadge(ctx, who.role, drawKey, pFoot, offY);
        if(resting) drawEmojiAbove(ctx, drawKey, pFoot, offY, "💤", 0.9);
        else if(emoji && emojiAlpha>0) drawEmojiAbove(ctx, drawKey, pFoot, offY, emoji, emojiAlpha);
      }
    }});

    // ---- WALKER: a standing figure moving out to a spot and back (왔다갔다) ----
    if(walking){
      const p = Math.max(0, Math.min(1, (t - st.startAt)/st.dur));
      const tri = p < 0.5 ? p*2 : (1-p)*2;                  // 0 → 1 → 0 (there and back)
      const wFoot = { x: st.from.x + (st.to.x-st.from.x)*tri,
                      y: st.from.y + (st.to.y-st.from.y)*tri };
      const bob = ANIM.reduce ? 0 : Math.abs(Math.sin(tsec*7.5 + phase))*2.6;  // walk bob (up only)
      drawables.push({ sortY: wFoot.y, draw:()=>{
        groundShadow(ctx, wFoot, 0.24);                     // anti-float (walking)
        drawPersonSprite(ctx, key, wFoot, bob, tint, null); // full standing sprite, correct depth
        drawRoleBadge(ctx, who.role, key, wFoot, bob);
      }});
    }
  });

  drawables.sort((a,b)=> a.sortY - b.sortY);
  drawables.forEach(d=> d.draw());

  // --- ambient: 2 slow-drifting dust motes (negligible cost) ---
  if(!ANIM.reduce){
    ctx.save();
    ctx.fillStyle = "rgba(255,248,230,0.16)";
    for(let m=0;m<2;m++){
      const mx = ISO.CW*0.5 + Math.sin(tsec*0.13 + m*2.3)*ISO.CW*0.34;
      const my = 110 + ((tsec*7 + m*150) % 300);
      ctx.beginPath(); ctx.arc(mx,my,1.6,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  // --- "CLICK ME" hint on the boss monitor: a dashed outline + a bobbing 💻
  //     bubble. Color-blind-safe (shape + icon + motion, never colour alone).
  //     Brighter + steadier when the pointer is actually hovering it. ---
  const mr = isoBossMonitorRect();
  if(mr){
    const pulse = ANIM.reduce ? 1 : (0.5 + 0.5*Math.sin(tsec*3));
    const a = isoMonitorHover ? (0.85 + 0.15*pulse) : (0.30 + 0.30*pulse);
    ctx.save();
    ctx.lineWidth = isoMonitorHover ? 3 : 2;
    ctx.strokeStyle = "rgba(245,196,81," + a.toFixed(3) + ")";
    ctx.setLineDash([5,3]);
    ctx.strokeRect(Math.round(mr.x), Math.round(mr.y), Math.round(mr.w), Math.round(mr.h));
    ctx.setLineDash([]);
    ctx.globalAlpha = isoMonitorHover ? 1 : 0.82;
    ctx.font = "16px system-ui,'Apple Color Emoji','Segoe UI Emoji',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.fillText("💻", mr.cx, mr.y - 3 - (ANIM.reduce?0:3*pulse));
    ctx.restore();
  }
  ctx.setTransform(1,0,0,1,0,0);   // clean context for the next frame
}

function drawEmojiAbove(ctx, key, foot, offY, emoji, alpha){
  const im = IMGS[key];
  const hpx = (im && im.naturalHeight) ? (im.naturalHeight - FOOT_MARGIN)*SPRITE[key].scale : 80;
  const topY = foot.y - hpx - (offY||0) - 4;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = "20px system-ui,'Apple Color Emoji','Segoe UI Emoji',sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.fillText(emoji, foot.x, topY);
  ctx.restore();
}

/* read reduced-motion preference + pause/resume on tab + page visibility */
function initAnimEnv(){
  ANIM.inited = true;
  if(typeof window!=="undefined" && window.matchMedia){
    try{
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      ANIM.reduce = !!mq.matches;
      const upd = ()=>{ ANIM.reduce = !!mq.matches; isoStartAnim(); };
      if(mq.addEventListener) mq.addEventListener("change", upd);
      else if(mq.addListener) mq.addListener(upd);
    }catch(e){ /* matchMedia unsupported — keep motion on */ }
  }
  if(typeof document!=="undefined" && document.addEventListener){
    document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) isoStartAnim(); });
  }
}

/* ---- make the monitor clickable: hit-test the boss-monitor box on the iso
 * canvas and open the DESK COMPUTER. A 💻 button exists too (discoverability +
 * mobile); this just makes the owner's "run it from the PC on your desk" literal. */
function isoCanvasToLogical(cv, e){
  const r = cv.getBoundingClientRect();
  const px = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
  const py = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
  return { x: (px - r.left) * (ISO.CW / (r.width||ISO.CW)),
           y: (py - r.top)  * (ISO.CH / (r.height||ISO.CH)) };
}
function isoInRect(p, m){ return !!m && p.x>=m.x && p.x<=m.x+m.w && p.y>=m.y && p.y<=m.y+m.h; }
/* undo the view zoom/pan so a canvas-space pointer maps back to room-logical space */
function isoUnview(p){ return { x:(p.x - isoView.tx)/isoView.z, y:(p.y - isoView.ty)/isoView.z }; }
function wireMonitorClick(){
  if(typeof document==="undefined") return;
  const cv = document.getElementById("iso-canvas");
  if(!cv || typeof cv.addEventListener!=="function") return;
  cv.addEventListener("mousemove", (e)=>{
    const hit = isoInRect(isoUnview(isoCanvasToLogical(cv, e)), isoBossMonitorRect());
    if(hit !== isoMonitorHover){ isoMonitorHover = hit; cv.style.cursor = hit?"pointer":"default"; isoStartAnim(); }
  });
  cv.addEventListener("mouseleave", ()=>{ if(isoMonitorHover){ isoMonitorHover=false; cv.style.cursor="default"; } });
  const openIfHit = (e)=>{
    if(isoInRect(isoUnview(isoCanvasToLogical(cv, e)), isoBossMonitorRect()) && typeof window.openPC==="function"){
      e.preventDefault(); window.openPC();
    }
  };
  cv.addEventListener("click", openIfHit);
}

if(typeof window !== "undefined" && window.addEventListener){
  window.addEventListener("DOMContentLoaded", ()=>{ loadSprites(); wireMonitorClick(); });
}
