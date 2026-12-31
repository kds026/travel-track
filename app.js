{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const MODES = { plane: ['비행기', 'M12 2c1 0 1.6 1.4 1.6 3v4.2L21 14v2l-7.400-2.200V18.600L16 20.300V21.700L12 20.700 8 21.700V20.300L10.400 18.600V13.800L3 16V14L10.400 9.200V5C10.400 3.400 11 2 12 2Z'], train: ['기차', 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3l2 3h-2.500l-1.500-2h-6l-1.500 2H5l2-3a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-.5 3v5h11V6ZM8 13.300a1.200 1.200 0 1 0 .1 0Zm8 0a1.200 1.200 0 1 0 .1 0Z'], car: ['자동차', 'M6.500 5h11l2.500 6 1 1v7h-3v-2H6v2H3v-7l1-1Zm1.300 2-1.500 4h11.400l-1.500-4ZM7 13a1.200 1.200 0 1 0 .1 0Zm10 0a1.200 1.200 0 1 0 .1 0Z'], ship: ['배', 'M11 2h2v3h4v5l3.500 1.500L18.500 17c-1 0-1.700-.8-3.200-.8S13 17.500 12 17.500s-1.800-1.300-3.300-1.300S6.500 17 5.500 17l-2-5.500L7 10V5h4ZM9 7v2.200l3-1.200 3 1.200V7ZM3 19c2 0 2.500 1 4.500 1s2.500-1 4.500-1 2.500 1 4.500 1 2.500-1 4.500-1v2c-2 0-2.500 1-4.500 1s-2.500-1-4.500-1-2.500 1-4.500 1S5 21 3 21Z'], walk: ['도보', 'M13 2a2 2 0 1 1-.1 0ZM10 7.500l3-.5 2.500 3.500 3 1v2l-4-1.200-1-1.300-.7 3.500 2.700 3V22h-2v-3.700L10.300 15 9 19l-3.500 3L4 20.500l3-2.500 1.500-7L7 12v3H5v-4.200Z'] };
const ico = m => `<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${(MODES[m] || MODES.plane)[1]}"/></svg>`;
const DEMO = [['서울', 'KR', 37.57, 127], ['도쿄', 'JP', 35.69, 139.75], ['샌프란시스코', 'US', 37.77, -122.42], ['뉴욕', 'US', 40.71, -74.01], ['런던', 'GB', 51.51, -.13], ['파리', 'FR', 48.86, 2.35, 'train'], ['서울', 'KR', 37.57, 127]].map(([n, cc, la, ln, m]) => ({ n, cc, la, ln, m: m || 'plane' }));
const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let all = [], year = now().slice(0, 4), extra = [], db = null, live = false, C = {}, places = [], cur = null, edit = null, busy = false;
const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const msg = t => { $('msg').textContent = t || ''; };
const cname = cc => C[cc]?.[0] || cc || '';
const bySeq = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o);
// 해를 넘겨 이어진 이동이면 지난해 마지막 도시를 앞에 붙여 구간이 끊기지 않게 한다.
const shown = () => { const G = [...all].sort(bySeq); if (year === 'all') return G; const i = G.findIndex(s => s.d.slice(0, 4) === year), L = G.filter(s => s.d.slice(0, 4) === year), p = G[i - 1]; return i > 0 && !L[0].j && Globe.km(p, L[0]) >= 2 ? [p, ...L] : L; };
const head = L => L.find(s => year === 'all' || s.d.slice(0, 4) === year);
const title = () => year === 'all' ? '나의 여행기록' : year;

// ---------- 화면
const cv = $('cv'), cx = cv.getContext('2d', { alpha: false }); let idle, film = null, t0 = 0, lat = 20, lng = 100, drag = null, spin = !matchMedia('(prefers-reduced-motion:reduce)').matches, dirty = true, last = 0;
const reel = () => { const s = shown(); return s.length ? s : DEMO; };
function size() { if (busy) return; const r = +$('ratio').value, w = Math.min($('cv').parentNode.clientWidth, innerHeight * .68 / r), px = Math.min(1080, Math.round(w * Math.min(devicePixelRatio || 1, 3) / 2) * 2); cv.style.width = w + 'px'; cv.style.height = w * r + 'px'; const h = Math.round(px * r / 2) * 2; if (cv.width !== px || cv.height !== h) { cv.width = px; cv.height = h; } dirty = true; }
const rs = new ResizeObserver(size); rs.observe(cv.parentNode); addEventListener('resize', size);
function frame(t) {
  requestAnimationFrame(frame); if (busy || document.hidden || $('dlg').open || $('out').open || $('rec').open || $('pho').open) { last = t; return; }
  if (film) { const s = (t - t0) / 1000; if (s >= film.length) stop(); else film.draw(cx, s); last = t; return; }
  if (!idle || (!spin && !dirty && !drag) || t - last < 30) return; if (spin && !drag) lng += Math.min(60, t - last) * .006; last = t; dirty = false; idle.draw(cx, lat, lng);
}
function stop() { film = null; $('play').textContent = '미리보기'; dirty = true; }
$('play').onclick = () => { if (film) return stop(); film = Globe.film(reel(), { title: title(), country: cname, speed: +$('speed').value }); t0 = performance.now(); $('play').textContent = '멈추기'; cv.scrollIntoView({ block: 'nearest' }); };
cv.onpointerdown = e => { if (film) return; drag = [e.clientX, lng]; cv.setPointerCapture(e.pointerId); };
cv.onpointermove = e => { if (drag) { lng = drag[1] - (e.clientX - drag[0]) * .35; dirty = true; } };
cv.onpointerup = cv.onpointercancel = () => { drag = null; };
for (const k of ['ratio', 'speed']) { const v = mem.get('trip-' + k); if (v && [...$(k).options].some(o => o.value === v)) $(k).value = v; $(k).onchange = () => { mem.set('trip-' + k, $(k).value); stop(); size(); }; }

function paint(reset) {
  const Y = [...new Set([now().slice(0, 4), ...extra, ...all.map(s => s.d.slice(0, 4)), ...(year === 'all' ? [] : [year])])].sort().reverse(), Z = +now().slice(0, 4) + 1;
  $('years').innerHTML = Y.map(y => `<button data-y="${esc(y)}" aria-pressed="${y === year}">${esc(y)}</button>`).join('') + (Y.length > 1 ? `<button data-y="all" aria-pressed="${year === 'all'}">전체</button>` : '') + `<select id="other" aria-label="다른 연도 열기"><option value="">다른 연도</option>${Array.from({ length: Z - 1969 }, (_, i) => Z - i).filter(y => !Y.includes(String(y))).map(y => `<option>${y}</option>`).join('')}</select>`;
  const L = shown(), none = !L.length, r = Globe.route(none ? [] : L).stats;
  $('empty').hidden = !live || !none; $('eh').textContent = year === 'all' ? '첫 여행을 기록해 보세요' : `${year}년 첫 여행을 기록해 보세요`;
  $('cap').textContent = live && none ? '예시 경로' : ''; $('stats').hidden = none; $('all').hidden = !all.length; $('make').disabled = !live || L.length < 2;
  $('stats').innerHTML = [['장소', r.places], ['이동', r.moves], ['국가', r.countries], ['km', r.km]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v.toLocaleString('ko-KR')}</dd></div>`).join('');
  $('list').innerHTML = L.map((s, i) => { const p = L[i - 1], n = L[i + 1], up = p && p.d === s.d, dn = n && n.d === s.d, k = p && Globe.km(p, s);
    return (k && s.j ? '<li class="l g"><span>여기서 새로 출발</span></li>' : k ? `<li class="l">${ico(s.m)}<span>${(MODES[s.m] || MODES.plane)[0]} · ${k.toLocaleString('ko-KR')} km</span></li>` : '') + `<li class="s"><span class="dot"></span><button class="p" data-e="${esc(s.id)}"><b>${Globe.flag(s.cc)} ${esc(s.n)}</b> <i>${esc(cname(s.cc))}</i><br><time>${+s.d.slice(5, 7)}월 ${+s.d.slice(8)}일${year === 'all' ? ` (${esc(s.d.slice(0, 4))})` : ''}</time>${s.memo ? `<span class="memo">${esc(s.memo)}</span>` : ''}</button><span class="mv">${up ? `<button data-u="${esc(s.id)}" aria-label="${esc(s.n)} 앞으로">↑</button>` : ''}${dn ? `<button data-n="${esc(s.id)}" aria-label="${esc(s.n)} 뒤로">↓</button>` : ''}</span></li>`; }).join('');
  const a = head(L), z = L[L.length - 1]; $('home').hidden = !(year !== 'all' && L.length > 1 && Globe.km(a, z) > 5); if (a) $('home').textContent = `${a.n}(으)로 돌아오기 추가`;
  const lg = lng; idle = Globe.idle(reel()); if (reset) { lat = idle.lat; lng = idle.lng; } else lng = lg; dirty = true; if (reset) stop();
}
const go = y => { year = y; paint(true); };
$('years').onclick = e => { const y = e.target.closest('[data-y]')?.dataset.y; if (y) go(y); };
$('years').onchange = e => { if (e.target.value) { extra.push(e.target.value); go(e.target.value); } };
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; const { e: id, u, n } = b.dataset; if (id) return open(all.find(s => s.id === id));
  const L = shown(), i = L.findIndex(s => s.id === (u || n)), A = L[i], B = L[i + (u ? -1 : 1)]; if (!A || !B) return; let [p, q] = [A.o, B.o]; if (p === q) q += u ? -1 : 1; put({ ...A, o: q, j: !!B.j }); put({ ...B, o: p, j: !!A.j }); paint(); };
$('home').onclick = () => { const L = shown(), a = head(L), z = L[L.length - 1]; open(null, { n: a.n, cc: a.cc, la: a.la, ln: a.ln, d: z.d, m: 'plane' }); };

// ---------- 저장
const strip = ({ id, ...r }) => r;
function put(s) { all = all.filter(x => x.id !== s.id).concat(s); return db ? db.doc('stops/' + s.id).set(strip(s)).catch(e => { fail(e); return false; }) : local(); }
let tt; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 2200); }
function drop(id) { all = all.filter(x => x.id !== id); return db ? db.doc('stops/' + id).delete().catch(fail) : local(); }
function local() { if (!mem.set('trip-stops', JSON.stringify(all))) { fail(); toast('저장하지 못했습니다'); return false; } return true; }
function fail() { msg('저장하지 못했습니다. 아이폰 저장 공간을 확인해 주세요.'); }
const good = s => s && typeof s.d === 'string' && /^\d{4}-\d\d-\d\d$/.test(s.d) && Number.isFinite(s.la) && Number.isFinite(s.ln) && s.n;
async function connect() {
  const slow = setTimeout(() => msg('기록을 불러오는 데 시간이 걸리고 있습니다. 인터넷 연결을 확인해 주세요.'), 10000);
  const on = L => { clearTimeout(slow); const first = !live; all = L.filter(good); live = true; $('add').disabled = $('ph').disabled = false; msg(''); paint(first); };
  try { db = await self.claude?.use('db') || null; } catch { db = null; }
  if (!db) { let L = []; try { L = JSON.parse(mem.get('trip-stops')) || []; } catch { } return on(L); }
  db.collection('stops').onSnapshot(q => { if (!q.docs.length && q.metadata?.fromCache) return; on(q.docs.map(d => ({ ...d.data(), id: d.id }))); }, () => { clearTimeout(slow); msg('기록을 불러오지 못했습니다. 페이지를 새로 열어 주세요.'); });
}

// ---------- 기록 모두 보기
function trips() { // 연도별 이동 목록. 첫 도시와 새 출발지는 이동이 아니다.
  const Y = {}, L = [...all].sort(bySeq); L.forEach((s, i) => { const T = Y[s.d.slice(0, 4)] ||= [], p = L[i - 1], k = p && !s.j ? Globe.km(p, s) : 0; if (k) T.push({ d: s.d, a: p, b: s, m: MODES[s.m] ? s.m : 'plane', k, memo: s.memo }); else if (s.memo || (!L[i + 1] || L[i + 1].j)) T.push({ d: s.d, b: s, k: 0, memo: s.memo }); });
  return Object.entries(Y).filter(e => e[1].length).sort((a, b) => b[0] - a[0]).map(([y, T]) => ({ y, T }));
}
const n0 = v => v.toLocaleString('ko-KR');
$('all').onclick = () => {
  $('rl').innerHTML = trips().map(({ y, T }) => { const F = T.filter(t => t.k && t.m === 'plane'), sum = L => L.reduce((n, t) => n + t.k, 0), M = T.filter(t => t.k); return `<section><h3>${esc(y)}년</h3><p>비행 ${F.length}회 ${n0(sum(F))} km${M.length > F.length ? ` · 전체 이동 ${M.length}회 ${n0(sum(M))} km` : ''}</p><ul>${T.map(t => `<li><time>${+t.d.slice(5, 7)}월 ${+t.d.slice(8)}일</time><span>${t.a ? esc(t.a.n) + ' → ' : ''}${Globe.flag(t.b.cc)} ${esc(t.b.n)}${t.memo ? `<q>${esc(t.memo)}</q>` : ''}</span><em>${t.k ? `${MODES[t.m][0]} ${n0(t.k)} km` : ''}</em></li>`).join('')}</ul></section>`; }).join('');
  $('rm').hidden = true; $('rec').showModal();
};
$('rx').onclick = () => $('rec').close();
$('csv').onclick = async () => {
  const c = v => `"${String(v ?? '').replace(/"/g, '""')}"`, R = [['날짜', '출발 도시', '출발 국가', '도착 도시', '도착 국가', '이동 방법', '거리(km)', '메모']];
  for (const { T } of trips().reverse()) for (const t of T) R.push([t.d, t.a?.n, t.a && cname(t.a.cc), t.b.n, cname(t.b.cc), t.k ? MODES[t.m][0] : '', t.k || '', t.memo]);
  const say = t => { $('rm').textContent = t; $('rm').hidden = false; };
  try { const d = await saver(); if (!d) return say('이 화면에서는 파일로 저장할 수 없습니다.'); await d.save({ filename: `여행기록-${now()}.csv`, data: new Blob(['\ufeff' + R.map(r => r.map(c).join(',')).join('\r\n')], { type: 'text/csv' }) }); say('파일을 넘겼습니다. “파일에 저장”을 고르면 나중에 열어 볼 수 있습니다.'); } catch (e) { if (e?.code !== 'declined') say('저장하지 못했습니다. 다시 눌러 주세요.'); }
};

// ---------- 입력
$('modes').innerHTML = Object.entries(MODES).map(([k, v]) => `<label>${ico(k)}${v[0]}<input type="radio" name="m" id="m-${k}" value="${k}"></label>`).join('');
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/[\s.,'’-]/g, '');
function match(t) {
  const q = norm(t), hit = []; if (!q) return [];
  for (const p of places) { const r = p.k.startsWith(q) || p.e.startsWith(q) ? 0 : p.k.includes(q) ? 1 : p.c.startsWith(q) ? 2 : p.e.includes(q) && q.length > 2 ? 3 : -1; if (r >= 0) hit.push([(p.k === q || p.e === q) ? -1 : r, p]); }
  return hit.sort((a, b) => a[0] - b[0]).slice(0, 30).map(h => h[1]);
}
function search() {
  if (!norm($('q').value)) return recent(); if (!places.length) { $('hits').innerHTML = '<p>도시 목록을 불러오는 중…</p>'; return; }
  const L = match($('q').value); list(L); if (!L.length) $('hits').innerHTML = '<p>찾는 곳이 없습니다. 영어 이름으로 찾거나, 가까운 도시를 고른 뒤 표시 이름을 바꿔 주세요.</p>';
}
let more = [], pool = [], from = null, slot = 'to', auto = true;
const upto = (d, y) => all.filter(s => s.d <= d && (!y || s.d.slice(0, 4) === d.slice(0, 4))).sort(bySeq).pop();
const autoFrom = () => { if (!edit && auto) { const s = upto($('dt').value); from = s ? { n: s.n, cc: s.cc, la: s.la, ln: s.ln } : null; } };
// 돌아갈 도시: 이어진 여행의 첫 출발지
function homeOf() {
  if (!cur || (!edit && !from)) return null; const G = [...all].sort(bySeq), id = edit ? edit.id : upto($('dt').value)?.id; let i = G.findIndex(s => s.id === id);
  let h; if (!edit && (i < 0 || Globe.km(G[i], from) >= 2)) h = from; else { const n = G[i + 1]; let k = i; while (k > 0 && !G[k].j) k--; h = G[k]; if (edit && n && !n.j && Globe.km(n, h) < 2) return null; }
  const e = more[more.length - 1], la = e ? e.la : parseFloat($('la').value), ln = e ? e.ln : parseFloat($('ln').value); return Globe.km(h, { la, ln }) < 2 ? null : { n: h.n, cc: h.cc, la: h.la, ln: h.ln };
}
function slots() {
  const hm = homeOf(); $('bl').hidden = !hm; if (hm) $('bl').firstChild.textContent = `돌아온 날 (${hm.n} 도착, 아직이면 비워 두세요)`; $('bt').min = more[more.length - 1]?.d || $('dt').value; $('mb').hidden = $('mr').hidden = !!edit; $('mb').textContent = slot === 'more' ? '도시 고르기 끝내기' : '+ 이어서 간 도시 추가'; slot === 'more' ? $('mb').before($('find')) : $('od').after($('find'));
  const lab = (b, c, none) => { b.lastChild.textContent = c ? `${Globe.flag(c.cc)} ${c.n}`.trim() : none; b.className = c ? '' : 'no'; };
  lab($('sf'), from, '고르기'); lab($('st'), cur && { cc: cur.cc, n: $('nm').value }, '고르기');
  $('sf').setAttribute('aria-pressed', slot === 'from'); $('st').setAttribute('aria-pressed', slot === 'to'); $('sf').disabled = !!edit;
  $('find').hidden = !slot; $('ql').firstChild.data = slot === 'from' ? '출발 도시 검색' : slot === 'more' ? '이어서 간 도시 검색 (여러 곳을 차례로 고르세요)' : '도착 도시 검색'; const ok = !!cur; $('rest').style.display = ok ? 'grid' : 'none'; $('save').hidden = !ok;
}
function seek(k) { slot = k; $('q').value = ''; slots(); recent(); $('q').focus(); }
$('sf').onclick = () => seek('from'); $('st').onclick = () => seek('to'); $('nm').oninput = slots;
function extras() {
  let p = $('dt').value; for (const m of more) { if (!m.t) m.d = p; p = m.d; }
  $('mr').innerHTML = more.map((m, i) => `<section><header>${Globe.flag(m.cc)} ${esc(m.n)}<button type="button" data-r="${i}" aria-label="${esc(m.n)} 빼기">빼기</button></header><input type="date" id="md${i}" data-d="${i}" value="${esc(m.d)}" aria-label="${esc(m.n)} 도착한 날"><select id="mm${i}" data-m="${i}" aria-label="${esc(m.n)} 이동 방법">${Object.entries(MODES).map(([k, v]) => `<option value="${k}" ${k === m.m ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></section>`).join('');
}
$('mb').onclick = () => { if (slot === 'more') { slot = null; $('q').blur(); slots(); } else seek('more'); };
$('mr').onchange = e => { $('ferr').hidden = true; const { d, m } = e.target.dataset; if (d !== undefined) { more[d].d = e.target.value; more[d].t = 1; extras(); slots(); } else if (m !== undefined) more[m].m = e.target.value; };
$('mr').onclick = e => { const r = e.target.closest('[data-r]')?.dataset.r; if (r !== undefined) { more.splice(r, 1); extras(); slots(); } };
$('dt').onchange = () => { autoFrom(); extras(); if (!edit && !from) slot = 'from'; slots(); };
function list(L) { pool = L; $('hits').innerHTML = L.map((p, i) => `<button type="button" data-i="${i}">${Globe.flag(p.cc)} ${esc(p.n)} <span>${p.en && p.en !== p.n ? esc(p.en) + ', ' : ''}${esc(cname(p.cc))}</span></button>`).join(''); }
function recent() { const L = []; for (const s of [...all].sort(bySeq).reverse()) if (!L.some(x => x.n === s.n)) L.push(s); list(L.slice(0, 5)); }
$('q').oninput = search;
$('hits').onclick = e => { const p = pool[e.target.closest('[data-i]')?.dataset.i]; if (!p) return; if (slot === 'more') { const a = more[more.length - 1] || { cc: cur.cc, la: +$('la').value, ln: +$('ln').value }; $('ferr').hidden = true; if (Globe.km(a, p) >= 2) more.push({ n: p.n, cc: p.cc, la: p.la, ln: p.ln, m: Photos.mode(a, p), d: a.d || $('dt').value }); extras(); return seek('more'); } if (slot === 'from') { from = { n: p.n, cc: p.cc, la: p.la, ln: p.ln }; auto = false; $('ferr').hidden = true; if (!cur) return seek('to'); slot = null; $('q').blur(); slots(); } else pick(p); };
function pick(p) { cur = { cc: p.cc }; $('nm').value = p.n; $('la').value = p.la; $('ln').value = p.ln; $('hits').innerHTML = ''; $('q').value = ''; $('ferr').hidden = true; if (edit || from) { slot = null; $('q').blur(); slots(); } else seek('from'); }
function open(s, d) {
  stop(); edit = s || null; cur = null; const L = shown(), z = L[L.length - 1], v = s || d, td = now();
  $('dh').textContent = s ? '여행지 수정' : '여행지 추가'; $('q').value = ''; $('nm').value = ''; $('bt').value = ''; more = []; extras(); $('hits').innerHTML = '';
  $('dt').value = v?.d || z?.d || (year === 'all' || year === td.slice(0, 4) ? td : year + '-01-01'); $('mm').value = v?.memo || ''; $('m-' + (MODES[v?.m] ? v.m : 'plane')).checked = true;
  const at = s ? L.findIndex(x => x.id === s.id) : -1, start = s && (at < 1 || s.j); $('mf').hidden = $('sf').hidden = $('arr').hidden = !!start; $('st').firstChild.textContent = start ? '출발 도시' : '도착 도시'; auto = true; from = s && at > 0 ? L[at - 1] : null; autoFrom(); $('del').hidden = !s; $('del').textContent = '이 여행지 삭제'; $('del').dataset.a = ''; $('ferr').hidden = true; $('dlg').querySelector('details').open = false;
  if (!$('dlg').open) $('dlg').showModal(); if (v) pick(v); else seek(from ? 'to' : 'from');
}
$('add').onclick = () => open();
for (const b of document.querySelectorAll('[data-x]')) b.onclick = () => $('dlg').close();
$('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('q').blur(); } };
$('form').onsubmit = async e => {
  e.preventDefault(); const la = parseFloat($('la').value), ln = parseFloat($('ln').value), n = $('nm').value.trim(), d = $('dt').value, bad = t => { $('ferr').textContent = t; $('ferr').hidden = false; };
  if (!cur) return bad('도시를 먼저 골라 주세요.'); if (!n) return bad('표시할 이름을 적어 주세요.'); if (!/^\d{4}-\d\d-\d\d$/.test(d)) return bad('도착한 날을 골라 주세요.');
  if (!(Math.abs(la) <= 90 && Math.abs(ln) <= 180)) return bad('위도는 -90~90, 경도는 -180~180 사이여야 합니다.');
  if (!edit && !from) { seek('from'); return bad('출발 도시를 골라 주세요.'); } if (!edit && Globe.km(from, { la, ln }) < 2) return bad('출발 도시와 도착 도시가 같습니다.');
  const hm = homeOf(), bd = hm ? $('bt').value : ''; let pd = d; if (!edit) for (const m of more) { if (!/^\d{4}-\d\d-\d\d$/.test(m.d)) return bad(`${m.n}에 도착한 날을 골라 주세요.`); if (m.d < pd) return bad(`${m.n}에 도착한 날이 앞 도시보다 빠릅니다.`); pd = m.d; }
  if (bd && bd < pd) return bad('돌아온 날이 도착한 날보다 빠릅니다.');
  // 직전 여행지에서 출발하지 않았으면 출발 도시를 새 시작점(j)으로 함께 저장한다.
  if (!edit) { const p = upto(d, true); if (!p || Globe.km(p, from) >= 2) put({ id: Date.now().toString(36) + 'f' + Math.random().toString(36).slice(2, 7), ...from, d, o: Math.max(0, ...all.filter(s => s.d === d).map(s => s.o)) + 1, m: 'plane', memo: '', j: true }); }
  const o = edit && edit.d === d ? edit.o : Math.max(0, ...all.filter(s => s.d === d).map(s => s.o)) + 1;
  const s = { id: edit?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), n, cc: cur.cc, la, ln, d, o, m: document.querySelector('[name=m]:checked').value, memo: $('mm').value.trim(), j: !!edit?.j };
  $('dlg').close(); msg(''); const done = put(s); let prev = s; if (!edit) more.forEach((m, i) => { prev = m; put({ id: Date.now().toString(36) + 'm' + i + Math.random().toString(36).slice(2, 7), n: m.n, cc: m.cc, la: m.la, ln: m.ln, d: m.d, o: Math.max(0, ...all.filter(x => x.d === m.d).map(x => x.o)) + 1, m: m.m, memo: '', j: false }); });
  if (bd) put({ id: Date.now().toString(36) + 'b' + Math.random().toString(36).slice(2, 7), ...hm, d: bd, o: Math.max(0, ...all.filter(x => x.d === bd).map(x => x.o)) + 1, m: prev === s ? s.m : Photos.mode(prev, hm), memo: '', j: false }); if (year !== 'all') year = d.slice(0, 4); paint(true); if (await done !== false) toast('저장했습니다');
};
$('del').onclick = () => { const b = $('del'); if (!b.dataset.a) { b.dataset.a = 1; b.textContent = '한 번 더 누르면 삭제됩니다'; return; } drop(edit.id); $('dlg').close(); paint(true); };

// ---------- 사진으로 만들기
let home = null, shots = [], found = [], hp = [];
const homeSet = c => { home = { n: c.n, cc: c.cc, la: c.la, ln: c.ln }; mem.set('trip-home', JSON.stringify(home)); $('hb').lastChild.textContent = `${Globe.flag(home.cc)} ${home.n}`; };
$('ph').onclick = () => { stop(); if (!home) { let h = null; try { h = JSON.parse(mem.get('trip-home')); } catch { } homeSet(h && Number.isFinite(h.la) && h.n ? h : [...all].sort(bySeq)[0] || DEMO[0]); } shots = []; found = []; $('pl').innerHTML = ''; $('ps').hidden = true; $('hf').hidden = true; $('pk').disabled = false; $('pk').textContent = '사진 고르기'; $('pt').textContent = '도시마다 사진 한두 장이면 충분합니다. 사진 속 위치와 날짜만 읽고, 사진은 어디로도 보내지 않습니다.'; $('pho').showModal(); };
$('px').onclick = () => $('pho').close();
$('hb').onclick = () => { $('hf').hidden = !$('hf').hidden; if (!$('hf').hidden) { $('hq').value = ''; $('hh').innerHTML = ''; $('hq').focus(); } };
$('hq').oninput = () => { hp = match($('hq').value).slice(0, 12); $('hh').innerHTML = hp.map((p, i) => `<button type="button" data-h="${i}">${Globe.flag(p.cc)} ${esc(p.n)} <span>${esc(cname(p.cc))}</span></button>`).join(''); };
$('hh').onclick = e => { const p = hp[e.target.closest('[data-h]')?.dataset.h]; if (!p) return; homeSet(p); $('hf').hidden = true; if (shots.length) build(); };
$('pk').onclick = () => $('pf').click();
$('pf').onchange = async () => {
  const F = [...$('pf').files]; if (!F.length) return; $('pk').disabled = true; $('ps').hidden = true;
  const { out, miss } = await Photos.read(F, n => { $('pt').textContent = `사진 ${F.length}장 중 ${n}장 읽는 중…`; }); $('pf').value = ''; await list0;
  const had = new Set(shots.map(s => s.d + s.t + s.la)); shots.push(...out.filter(s => !had.has(s.d + s.t + s.la))); $('pk').disabled = false; $('pk').textContent = '사진 더 고르기';
  const no = miss.place + miss.date; build(no ? ` ${no}장은 위치나 날짜가 없어 뺐습니다.` : '', !out.length);
};
function build(extra = '', none) {
  found = Photos.trips(shots, home, places).map(t => ({ ...t, dup: all.some(s => s.d >= t.d && s.d <= t.ret) })).map(t => ({ ...t, on: !t.dup })).reverse();
  $('pt').textContent = none && !shots.length ? '고른 사진에 위치 정보가 없습니다. 사진 고르는 화면의 “옵션”에서 “위치”가 켜져 있는지 확인하고 다시 골라 주세요. 스크린샷이나 메신저로 받은 사진에는 위치가 없습니다.' : found.length ? `여행 ${found.length}개를 찾았습니다. 저장할 여행을 확인하세요. 이동 방법은 거리로 짐작한 것이라 저장한 뒤 바꿀 수 있습니다.${extra}` : `집(${home.n}) 근처에서 찍은 사진만 있습니다. 집 도시가 맞는지 확인해 주세요.${extra}`; cards();
}
const kd = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
function cards() {
  $('pl').innerHTML = found.map((t, i) => `<section><label><input type="checkbox" id="t${i}" data-t="${i}" ${t.on ? 'checked' : ''}><span>${esc(t.d.slice(0, 4))}년 ${kd(t.d)} ~ ${t.ret.slice(0, 4) !== t.d.slice(0, 4) ? t.ret.slice(0, 4) + '년 ' : ''}${kd(t.ret)}<small>${t.dup ? '이 기간에 이미 기록이 있습니다' : `사진 ${t.v.reduce((n, v) => n + v.k, 0)}장`}</small></span></label><div class="ch"><span>${esc(home.n)} →</span>${t.v.map((v, k) => `<button type="button" data-c="${i}-${k}" aria-label="${esc(v.n)} 빼기">${Globe.flag(v.cc)} ${esc(v.n)}</button>`).join('')}<span>→ ${esc(home.n)}</span></div></section>`).join('');
  const n = found.filter(t => t.on).length; $('ps').hidden = !found.length; $('ps').disabled = !n; $('ps').textContent = n ? `여행 ${n}개 저장` : '저장할 여행을 고르세요';
}
$('pl').onchange = e => { const t = found[e.target.dataset.t]; if (t) { t.on = e.target.checked; cards(); } };
$('pl').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; const [i, k] = c.split('-').map(Number), t = found[i]; t.v.splice(k, 1); t.v = t.v.filter((v, q) => !q || Globe.km(t.v[q - 1], v) >= 2); if (!t.v.length) found.splice(i, 1); else t.d = t.v[0].d; cards(); };
$('ps').onclick = async () => {
  $('ps').disabled = true; const jobs = [], L = found.filter(t => t.on).sort((a, b) => (a.d < b.d ? -1 : 1)); let q = 0;
  const add = (c, d, m, j) => jobs.push(put({ id: Date.now().toString(36) + 'p' + (q++).toString(36) + Math.random().toString(36).slice(2, 6), n: c.n, cc: c.cc, la: c.la, ln: c.ln, d, o: Math.max(0, ...all.filter(s => s.d === d).map(s => s.o)) + 1, m, memo: '', j: !!j }));
  for (const t of L) { const p = upto(t.d, true); if (!p || Globe.km(p, home) >= 2) add(home, t.d, 'plane', true); let a = home; for (const v of t.v) { add(v, v.d, Photos.mode(a, v)); a = v; } add(home, t.ret, Photos.mode(a, home)); }
  const ok = (await Promise.all(jobs)).every(r => r !== false); $('pho').close(); const ys = new Set(L.map(t => t.d.slice(0, 4))); year = ys.size > 1 ? 'all' : [...ys][0]; paint(true); if (ok) toast(`여행 ${L.length}개를 저장했습니다`);
};

// ---------- 영상
let cancel = false, blob = null, url = '';
const nap = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
async function codec(w, h) { if (!self.VideoEncoder || !self.VideoFrame) return null; for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const k = { codec: c, width: w, height: h, bitrate: 11e6, framerate: 30 }; try { if ((await VideoEncoder.isConfigSupported(k)).supported) return k; } catch { } } return null; }
const script = (src, g) => self[g] ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = () => n(Error('load')); document.body.append(s); });
$('make').onclick = async () => {
  stop(); cancel = false; blob = null; const bar = $('prog').firstChild; bar.style.width = 0; $('prog').hidden = false; $('vid').hidden = $('sv').hidden = true; $('oh').textContent = '영상 만드는 중'; $('ox').textContent = '취소'; $('ot').textContent = '지도를 준비하고 있습니다. 끝날 때까지 이 화면을 켜 두세요.'; $('out').showModal();
  const W = 1080, H = +$('ratio').value > 1 ? 1920 : 1080, say = p => { bar.style.width = p * 100 + '%'; $('ot').textContent = `${Math.round(p * 100)}% · 끝날 때까지 이 화면을 켜 두세요.`; };
  let enc;
  try {
    await full; busy = true; cv.width = W; cv.height = H;
    const f = Globe.film(shown(), { title: title(), country: cname, speed: +$('speed').value }), N = Math.ceil(f.length * 30), k = await codec(W, H);
    if (k) {
      await script('mp4-muxer.js', 'Mp4Muxer'); let bad = null; const M = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: 30 }, fastStart: 'in-memory' });
      enc = new VideoEncoder({ output: (c, m) => M.addVideoChunk(c, m), error: e => { bad = e; } }); enc.configure(k);
      for (let i = 0; i < N && !cancel; i++) { if (bad) throw bad; f.draw(cx, i / 30); const v = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / 30), duration: 33333 }); enc.encode(v, { keyFrame: i % 60 === 0 }); v.close(); while (enc.encodeQueueSize > 4 && !bad && !cancel) await new Promise(r => setTimeout(r, 4)); if (i % 3 === 0) { say(i / N); await nap(); } }
      if (!cancel) { await enc.flush(); if (bad) throw bad; M.finalize(); blob = new Blob([M.target.buffer], { type: 'video/mp4' }); }
    } else if (self.MediaRecorder && cv.captureStream) {
      const type = ['video/mp4', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), R = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 11e6 }), B = []; R.ondataavailable = e => B.push(e.data);
      const end = new Promise(r => { R.onstop = r; }); f.draw(cx, 0); R.start(1000); const s0 = performance.now(); await new Promise(r => { const go = () => { const t = (performance.now() - s0) / 1000; if (t >= f.length || cancel) return r(); f.draw(cx, t); say(t / f.length); requestAnimationFrame(go); }; go(); }); R.stop(); await end; if (!cancel) blob = new Blob(B, { type });
    } else throw Error('unsupported');
    if (blob) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); $('vid').src = url; $('vid').hidden = false; $('vid').play().catch(() => { }); $('prog').hidden = true; $('oh').textContent = '영상이 완성됐습니다'; $('ox').textContent = '닫기';
      const dl = await saver(); $('sv').hidden = !dl; $('ot').textContent = dl ? '저장을 누르고 공유 화면에서 “비디오 저장”을 고르면 사진 앱에 들어갑니다.' : '이 화면에서는 파일로 저장할 수 없습니다. iOS를 최신 버전으로 업데이트해 주세요.'; }
  } catch (e) { console.error(e); $('prog').hidden = true; $('oh').textContent = '영상을 만들지 못했습니다'; $('ox').textContent = '닫기'; $('ot').textContent = e.message === 'unsupported' ? '이 기기에서는 영상 만들기를 지원하지 않습니다. iOS를 최신 버전으로 업데이트한 뒤 다시 시도해 주세요.' : '다른 앱으로 나갔거나 메모리가 부족했을 수 있습니다. 이 화면을 켜 둔 채 다시 시도해 주세요.'; }
  finally { try { if (enc && enc.state !== 'closed') enc.close(); } catch { } busy = false; size(); }
};
const saver = () => ({ save });
// 공유 화면을 연다. 지원하지 않는 브라우저에서는 내려받는다.
async function save({ filename, data }) {
  const f = new File([data], filename, { type: data.type });
  if (navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { throw e.name === 'AbortError' ? { code: 'declined' } : e; } }
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
$('bout').onclick = () => { if (!all.length) return msg('백업할 기록이 아직 없습니다.'); save({ filename: `여행기록-백업-${now()}.json`, data: new Blob([JSON.stringify({ app: 'travel-track', stops: all })], { type: 'application/json' }) }).then(() => msg('백업 파일을 넘겼습니다. “파일에 저장”을 고르면 iCloud Drive에 보관됩니다.'), e => { if (e?.code !== 'declined') msg('백업하지 못했습니다. 다시 시도해 주세요.'); }); };
$('bin').onclick = () => $('bf').click();
$('bf').onchange = async () => { const f = $('bf').files[0]; $('bf').value = ''; if (!f) return; try { const L = JSON.parse(await f.text()).stops.filter(s => good(s) && s.id).map(s => ({ ...s, id: String(s.id), n: String(s.n), cc: String(s.cc || ''), o: +s.o || 0 })); if (!L.length) throw 0; const m = new Map(all.map(s => [s.id, s])); for (const s of L) m.set(s.id, s); all = [...m.values()]; local(); year = [...L].sort(bySeq).pop().d.slice(0, 4); paint(true); msg(`여행지 ${L.length}곳을 불러왔습니다.`); } catch { msg('이 앱의 백업 파일이 아닙니다.'); } };
if (/iPhone|iPad/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode:standalone)').matches)) $('inst').hidden = false;
navigator.storage?.persist?.().catch(() => { });
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!$('dlg').open && !$('out').open) location.reload(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
$('ox').onclick = () => $('out').close();
$('out').onclose = () => { cancel = true; $('vid').pause(); };
$('sv').onclick = async () => { const b = $('sv'); b.disabled = true; try { const d = await saver(); await d.save({ filename: `여행기록-${year === 'all' ? '전체' : year}.${blob.type.includes('webm') ? 'webm' : 'mp4'}`, data: blob }); $('ot').textContent = '저장 화면으로 넘겼습니다.'; } catch (e) { $('ot').textContent = e?.code === 'declined' ? '저장을 취소했습니다. 다시 누르면 저장할 수 있습니다.' : e?.code === 'host_unavailable' ? '이 앱에서는 저장할 수 없습니다.' : '저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; } b.disabled = false; };

// ---------- 시작
const hot = self.claude?.hot; hot?.snapshot?.(() => ({ y: year, f: $('dlg').open && cur ? { id: edit?.id, n: $('nm').value, cc: cur.cc, la: $('la').value, ln: $('ln').value, d: $('dt').value, m: document.querySelector('[name=m]:checked')?.value, memo: $('mm').value } : null }));
const back = d => { if (d?.y) go(d.y); if (d?.f) { const s = d.f; open(null, s); if (s.id) edit = { id: s.id, d: null }; } };
let full = Promise.resolve();
size(); paint(true); requestAnimationFrame(frame); connect();
const list0 = fetch('places.json').then(r => r.json()).then(j => { C = j.countries; places = j.places.map(([k, en, cc, la, ln, pop]) => ({ n: k || en, en, cc, la, ln, pop, k: norm(k), e: norm(en), c: norm(cname(cc)) })); paint(); if ($('dlg').open && $('q').value) search(); }).catch(() => msg('도시 목록을 불러오지 못했습니다. 페이지를 새로 열어 주세요.'));
Globe.load().then(r => { dirty = true; full = Promise.all([r.full, list0]).then(() => { dirty = true; }); }).catch(() => { $('cap').textContent = '이 기기에서는 지구본을 표시할 수 없습니다.'; });
hot?.ready ? hot.ready(back) : back(hot?.data);
}
