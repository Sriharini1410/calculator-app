const $ = id => document.getElementById(id);
let expr = '', ans = 0, deg = true, inv = false, done = false, hist = [];
try { hist = JSON.parse(localStorage.getItem('calci-hist')) || []; } catch (e) {}

/* ---------- expression engine (no eval) ---------- */
function tokenize(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      t.push({ n: parseFloat(s.slice(i, j)) }); i = j;
    } else if (/[a-zA-Z]/.test(c)) {
      let j = i; while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      const w = s.slice(i, j);
      if (s[j] === '(') t.push({ f: w });
      else if (w === 'e') t.push({ n: Math.E });
      else if (w === 'Ans') t.push({ n: ans });
      else throw 0;
      i = j;
    } else if (c === 'π') { t.push({ n: Math.PI }); i++; }
    else if (c === '√') { t.push({ f: 'sqrt' }); i++; }
    else { t.push({ o: c }); i++; }
  }
  return t;
}
function fact(n) {
  if (n < 0 || n !== Math.floor(n) || n > 170) return NaN;
  let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
}
function fn(f, a) {
  const r = x => deg ? x * Math.PI / 180 : x, d = x => deg ? x * 180 / Math.PI : x;
  switch (f) {
    case 'sin': return Math.sin(r(a));
    case 'cos': return Math.cos(r(a));
    case 'tan': return Math.tan(r(a));
    case 'asin': return d(Math.asin(a));
    case 'acos': return d(Math.acos(a));
    case 'atan': return d(Math.atan(a));
    case 'ln': return Math.log(a);
    case 'log': return Math.log10(a);
    case 'sqrt': return Math.sqrt(a);
  }
  throw 0;
}
function calc(s) {
  const t = tokenize(s); let p = 0;
  const isO = o => t[p] && t[p].o === o;
  const expr_ = () => { let v = term(); while (isO('+') || isO('−')) v = t[p++].o === '+' ? v + term() : v - term(); return v; };
  const term = () => {
    let v = un();
    for (;;) {
      if (isO('×')) { p++; v *= un(); }
      else if (isO('÷')) { p++; v /= un(); }
      else if (t[p] && (t[p].n !== undefined || t[p].f || isO('('))) v *= un();
      else return v;
    }
  };
  const un = () => { if (isO('−')) { p++; return -un(); } if (isO('+')) { p++; return un(); } return pw(); };
  const pw = () => { const b = post(); if (isO('^')) { p++; return Math.pow(b, un()); } return b; };
  const post = () => { let v = prim(); while (isO('!') || isO('%')) v = t[p++].o === '!' ? fact(v) : v / 100; return v; };
  const prim = () => {
    const k = t[p++]; if (!k) throw 0;
    if (k.n !== undefined) return k.n;
    if (k.f) { if (!isO('(')) throw 0; p++; const a = expr_(); if (isO(')')) p++; return fn(k.f, a); }
    if (k.o === '(') { const a = expr_(); if (isO(')')) p++; return a; }
    throw 0;
  };
  const r = expr_(); if (p < t.length) throw 0; return r;
}
function fmt(r) {
  if (!isFinite(r)) return 'Error';
  if (Math.abs(r) < 1e-12) r = 0;
  return parseFloat(r.toPrecision(12)).toString()
    .replace(/e\+?(-?\d+)/, (m, x) => '×10^(' + x + ')').replace(/-/g, '−');
}

/* ---------- screen ---------- */
function show(sub) {
  $('expr').textContent = expr || '0';
  $('expr').scrollLeft = $('expr').scrollWidth;
  if (sub !== undefined) { $('res').textContent = sub; return; }
  let p = '';
  if (/[+−×÷^!%]|\(|[a-zπ√]/.test(expr)) { try { p = fmt(calc(expr)); if (p === 'Error') p = ''; } catch (e) {} }
  $('res').textContent = p;
}

/* ---------- keys ---------- */
const INS = { '1/x': '1÷(', 'x²': '^2', 'x³': '^3', 'log': 'log(', 'ln': 'ln(', '√': '√(' };
function put(k) {
  const isOp = /^[+−×÷^!%]/.test(k);
  if (done && !isOp) expr = '';
  done = false;
  if (/[+−×÷^]$/.test(expr) && /^[+×÷^]/.test(k)) expr = expr.slice(0, -1);
  expr += k; show();
}
function paren() {
  const o = (expr.match(/\(/g) || []).length, c = (expr.match(/\)/g) || []).length;
  put(o > c && /[0-9)πe!%]$/.test(expr) ? ')' : '(');
}
function equals() {
  if (!expr) return;
  try {
    const r = calc(expr), s = fmt(r);
    if (s === 'Error') return show('Error');
    hist.unshift({ e: expr, r: s }); hist = hist.slice(0, 50);
    try { localStorage.setItem('calci-hist', JSON.stringify(hist)); } catch (e) {}
    ans = r; const old = expr; expr = s; done = true; show(old + ' ='); 
  } catch (e) { show('Error'); }
}
function press(k) {
  if (k === 'C') { expr = ''; done = false; return show(''); }
  if (k === '⌫') { if (done) { expr = ''; done = false; return show(''); } expr = expr.replace(/(asin|acos|atan|sin|cos|tan|ln|log)\($|Ans$|[\s\S]$/, ''); return show(); }
  if (k === '=') return equals();
  if (k === '()') return paren();
  if (k === 'Inv') { inv = !inv; return labels(); }
  if (['sin', 'cos', 'tan'].includes(k)) { const f = (inv ? 'a' : '') + k + '('; inv = false; labels(); return put(f); }
  put(INS[k] || k);
}
function labels() {
  document.querySelectorAll('#sci [data-k]').forEach(b => {
    const k = b.dataset.k;
    if (['sin', 'cos', 'tan'].includes(k)) b.textContent = inv ? k + '⁻¹' : k;
    if (k === 'Inv') b.style.color = inv ? 'var(--ok)' : '';
  });
}
function build(box, rows, cls) {
  rows.forEach(r => r.forEach(k => {
    const b = document.createElement('button');
    b.textContent = k === '()' ? '( )' : k; b.dataset.k = k;
    if (cls && cls[k]) b.className = cls[k];
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (navigator.vibrate) navigator.vibrate(8); press(k); });
    b.onclick = e => { if (e.detail === 0) press(k); };
    box.appendChild(b);
  }));
}
build($('sci'), [['Inv', 'sin', 'cos', 'tan', 'π'], ['log', 'ln', '√', '^', 'e'], ['!', '1/x', 'x²', 'x³', 'Ans']]);
build($('basic'), [['C', '()', '%', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'], ['⌫', '0', '.', '=']],
  { 'C': 'cl', '()': 'op', '%': 'op', '÷': 'op', '×': 'op', '−': 'op', '+': 'op', '⌫': 'op', '=': 'eq' });

/* ---------- top bar & history ---------- */
$('sBtn').onclick = () => { $('sci').classList.toggle('on'); $('sBtn').classList.toggle('on'); };
$('dBtn').onclick = () => { deg = !deg; $('dBtn').textContent = deg ? 'DEG' : 'RAD'; show(); };
function drawHist() {
  const ul = $('hList'); ul.innerHTML = '';
  if (!hist.length) { ul.innerHTML = '<li class="none">No calculations yet. Press = to save one here.</li>'; return; }
  hist.forEach(h => {
    const li = document.createElement('li'), sm = document.createElement('small'), sp = document.createElement('span');
    sm.textContent = h.e + ' ='; sp.textContent = h.r; li.append(sm, sp);
    li.onclick = () => { expr = h.r; done = true; show(''); $('hist').hidden = true; };
    ul.appendChild(li);
  });
}
$('hBtn').onclick = () => { drawHist(); $('hist').hidden = false; };
$('hX').onclick = () => { $('hist').hidden = true; };
$('hClr').onclick = () => { hist = []; try { localStorage.removeItem('calci-hist'); } catch (e) {} drawHist(); };
document.addEventListener('keydown', e => {
  const m = { '*': '×', '/': '÷', '-': '−', 'Enter': '=', '=': '=', 'Backspace': '⌫', 'Escape': 'C', '(': '(', ')': ')' };
  const k = m[e.key] || (/^[0-9.+^!%]$/.test(e.key) ? e.key : null);
  if (k) { e.preventDefault(); press(k); }
});
show('');
