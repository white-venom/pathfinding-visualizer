// Grid pathfinding visualizer. Draw walls, drag the endpoints, pick an
// algorithm, watch it search. Everything is plain DOM — one div per cell.

const ROWS = 23;
const COLS = 51;

const gridEl = document.getElementById('grid');
const statsEl = document.getElementById('stats');
const runBtn = document.getElementById('run');

let walls = new Set();                 // "r,c" strings
let start = { r: 11, c: 8 };
let end = { r: 11, c: 42 };
let cells = [];                        // cells[r][c] = div
let running = false;

const key = (r, c) => r + ',' + c;
const inBounds = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;

function build() {
  gridEl.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
  gridEl.innerHTML = '';
  cells = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const d = document.createElement('div');
      d.className = 'cell';
      d.dataset.r = r; d.dataset.c = c;
      gridEl.appendChild(d);
      row.push(d);
    }
    cells.push(row);
  }
  paintStatic();
}

// (re)draw walls + start/end, wiping any search colouring
function paintStatic() {
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const cl = cells[r][c].classList;
      cl.remove('visited', 'frontier', 'path', 'start', 'end');
      cl.toggle('wall', walls.has(key(r, c)));
    }
  cells[start.r][start.c].classList.add('start');
  cells[end.r][end.c].classList.add('end');
}

function clearSearch() {
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      cells[r][c].classList.remove('visited', 'frontier', 'path');
}

// ---- drawing walls / dragging endpoints ----
let drag = null;      // 'wall-on' | 'wall-off' | 'start' | 'end'
function cellAt(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || !el.classList.contains('cell')) return null;
  return { r: +el.dataset.r, c: +el.dataset.c };
}
gridEl.addEventListener('pointerdown', (e) => {
  if (running) return;
  const p = cellAt(e); if (!p) return;
  e.preventDefault();
  if (p.r === start.r && p.c === start.c) drag = 'start';
  else if (p.r === end.r && p.c === end.c) drag = 'end';
  else { drag = walls.has(key(p.r, p.c)) ? 'wall-off' : 'wall-on'; applyDrag(p); }
});
gridEl.addEventListener('pointermove', (e) => { if (drag) { const p = cellAt(e); if (p) applyDrag(p); } });
window.addEventListener('pointerup', () => { drag = null; });

function applyDrag(p) {
  const k = key(p.r, p.c);
  const isEndpoint = (p.r === start.r && p.c === start.c) || (p.r === end.r && p.c === end.c);
  if (drag === 'wall-on' && !isEndpoint) { walls.add(k); cells[p.r][p.c].classList.add('wall'); }
  else if (drag === 'wall-off') { walls.delete(k); cells[p.r][p.c].classList.remove('wall'); }
  else if (drag === 'start' && !walls.has(k) && !(p.r === end.r && p.c === end.c)) { start = p; paintStatic(); clearSearch(); }
  else if (drag === 'end' && !walls.has(k) && !(p.r === start.r && p.c === start.c)) { end = p; paintStatic(); clearSearch(); }
}

// ---- a tiny binary heap keyed by priority ----
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item, p) { this.a.push({ item, p }); this._up(this.a.length - 1); }
  pop() {
    const top = this.a[0], last = this.a.pop();
    if (this.a.length) { this.a[0] = last; this._down(0); }
    return top.item;
  }
  _up(i) { while (i > 0) { const par = (i - 1) >> 1; if (this.a[par].p <= this.a[i].p) break; [this.a[par], this.a[i]] = [this.a[i], this.a[par]]; i = par; } }
  _down(i) {
    const n = this.a.length;
    for (;;) { let s = i, l = 2 * i + 1, r = l + 1;
      if (l < n && this.a[l].p < this.a[s].p) s = l;
      if (r < n && this.a[r].p < this.a[s].p) s = r;
      if (s === i) break; [this.a[s], this.a[i]] = [this.a[i], this.a[s]]; i = s;
    }
  }
}

const manhattan = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
const NB = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// Returns { order: cells in the sequence they were settled, path: start..end (or []) }.
function search(algo) {
  const order = [];
  const prev = {};
  const dist = {};
  const seen = new Set();
  const sk = key(start.r, start.c);
  dist[sk] = 0;
  const heap = new Heap();
  const h = (r, c) => manhattan({ r, c }, end);
  const prio = (r, c) => {
    if (algo === 'bfs') return dist[key(r, c)];             // FIFO-ish via insertion dist
    if (algo === 'dijkstra') return dist[key(r, c)];
    if (algo === 'greedy') return h(r, c);
    return dist[key(r, c)] + h(r, c);                        // A*
  };
  heap.push(start, prio(start.r, start.c));

  while (heap.size) {
    const cur = heap.pop();
    const ck = key(cur.r, cur.c);
    if (seen.has(ck)) continue;
    seen.add(ck);
    order.push(cur);
    if (cur.r === end.r && cur.c === end.c) break;
    for (const [dr, dc] of NB) {
      const nr = cur.r + dr, nc = cur.c + dc;
      if (!inBounds(nr, nc)) continue;
      const nk = key(nr, nc);
      if (walls.has(nk) || seen.has(nk)) continue;
      const nd = dist[ck] + 1;
      if (dist[nk] === undefined || nd < dist[nk]) { dist[nk] = nd; prev[nk] = cur; heap.push({ r: nr, c: nc }, prio(nr, nc)); }
    }
  }

  // rebuild path if we reached the end
  const path = [];
  const ek = key(end.r, end.c);
  if (seen.has(ek)) {
    let n = end;
    while (n) { path.unshift(n); n = prev[key(n.r, n.c)]; }
  }
  return { order, path };
}

const DELAY = { fast: 4, mid: 14, slow: 40 };
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

async function run() {
  if (running) return;
  running = true; setControls(false);
  clearSearch();
  const algo = document.getElementById('algo').value;
  const d = DELAY[document.getElementById('speed').value];
  const { order, path } = search(algo);

  for (const cell of order) {
    if (!(cell.r === start.r && cell.c === start.c) && !(cell.r === end.r && cell.c === end.c))
      cells[cell.r][cell.c].classList.add('visited');
    if (d) await sleep(d);
  }
  for (const cell of path) {
    if (!(cell.r === start.r && cell.c === start.c) && !(cell.r === end.r && cell.c === end.c))
      cells[cell.r][cell.c].classList.add('path');
    await sleep(Math.max(8, d));
  }
  statsEl.textContent = path.length
    ? `${algo.toUpperCase()} — explored ${order.length} cells, path length ${path.length - 1}`
    : `${algo.toUpperCase()} — no path (explored ${order.length} cells)`;
  running = false; setControls(true);
}

function setControls(on) {
  document.querySelectorAll('button, select').forEach((b) => (b.disabled = !on));
}

// random maze — just scatter walls, then clear the endpoints
function randomMaze() {
  if (running) return;
  walls = new Set();
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (Math.random() < 0.28 && !(r === start.r && c === start.c) && !(r === end.r && c === end.c))
        walls.add(key(r, c));
  paintStatic(); clearSearch(); statsEl.textContent = '';
}

runBtn.addEventListener('click', run);
document.getElementById('maze').addEventListener('click', randomMaze);
document.getElementById('clearPath').addEventListener('click', () => { if (!running) { clearSearch(); statsEl.textContent = ''; } });
document.getElementById('clearWalls').addEventListener('click', () => { if (!running) { walls = new Set(); paintStatic(); clearSearch(); statsEl.textContent = ''; } });

build();
