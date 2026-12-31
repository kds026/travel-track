// 사진의 촬영 위치·날짜(EXIF)를 읽어 여행 후보를 만든다. 사진은 기기 밖으로 나가지 않는다.
const Photos = (() => {
  const DAY = 864e5, ms = d => { const [y, m, k] = d.split('-').map(Number); return Date.UTC(y, m - 1, k); };
  function exif(buf) { // JPEG와 HEIC 모두 "Exif\0\0" 뒤에 TIFF 블록이 온다
    const u = new Uint8Array(buf), v = new DataView(buf);
    for (let i = 0; i < u.length - 14; i++) {
      if (u[i] !== 0x45 || u[i + 1] !== 0x78 || u[i + 2] !== 0x69 || u[i + 3] !== 0x66 || u[i + 4] || u[i + 5]) continue;
      const b = i + 6, le = u[b] === 0x49 && u[b + 1] === 0x49; if (!le && !(u[b] === 0x4d && u[b + 1] === 0x4d)) continue;
      try {
        const S = o => v.getUint16(b + o, le), I = o => v.getUint32(b + o, le); if (S(2) !== 42) continue;
        const dir = o => { const m = {}; for (let n = S(o), k = 0; k < n; k++) { const e = o + 2 + k * 12; m[S(e)] = { t: S(e + 2), n: I(e + 4), e }; } return m; };
        const str = x => { const o = x.n > 4 ? I(x.e + 8) : x.e + 8; let s = ''; for (let k = 0; k < x.n; k++) { const c = u[b + o + k]; if (!c) break; s += String.fromCharCode(c); } return s; };
        const deg = x => { const o = I(x.e + 8), r = k => { const q = I(o + k * 8 + 4); return q ? I(o + k * 8) / q : 0; }; return r(0) + r(1) / 60 + r(2) / 3600; };
        const D0 = dir(I(4)), X = D0[0x8769] ? dir(I(D0[0x8769].e + 8)) : {}, G = D0[0x8825] ? dir(I(D0[0x8825].e + 8)) : {}, out = {};
        const t = (X[0x9003] && str(X[0x9003])) || (X[0x9004] && str(X[0x9004])) || (D0[0x132] && str(D0[0x132])) || ''; const m = /^(\d{4}):(\d\d):(\d\d)[ T](\d\d:\d\d)?/.exec(t); if (m && +m[1] > 1900 && +m[2]) { out.d = `${m[1]}-${m[2]}-${m[3]}`; out.t = m[4] || '12:00'; }
        if (G[2] && G[4]) { const la = deg(G[2]) * (G[1] && str(G[1]) === 'S' ? -1 : 1), ln = deg(G[4]) * (G[3] && str(G[3]) === 'W' ? -1 : 1); if (Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 && (la || ln)) { out.la = la; out.ln = ln; } }
        return out;
      } catch { }
    }
    return null;
  }
  async function read(files, say) {
    const out = [], miss = { place: 0, date: 0 }; let i = 0, done = 0;
    const one = async () => { while (i < files.length) { const f = files[i++]; let x = null; try { x = exif(await f.slice(0, 262144).arrayBuffer()); if (!x && f.size > 262144) x = exif(await f.arrayBuffer()); } catch { } if (x?.la === undefined) miss.place++; else if (!x.d) miss.date++; else out.push(x); say(++done); } };
    await Promise.all([one(), one(), one()]); return { out, miss };
  }
  function city(places, p) { // 가까운 곳 중 잘 알려진 도시를 우선한다
    let best = null, bs = 1e9, near = null, nd = 1e9;
    for (const c of places) { if (Math.abs(c.la - p.la) > 3) continue; const k = Globe.km(c, p); if (k < nd) { nd = k; near = c; } if (k <= 45) { const s = k - 10 * Math.log10(Math.max(c.pop, 1000)) - (c.k ? 8 : 0); if (s < bs) { bs = s; best = c; } } }
    best = best || (nd < 300 ? near : null); return best ? { n: best.n, cc: best.cc, la: best.la, ln: best.ln } : { n: `${p.la.toFixed(1)}, ${p.ln.toFixed(1)}`, cc: '', la: +p.la.toFixed(3), ln: +p.ln.toFixed(3) };
  }
  const WIDE = ['US', 'CA', 'AU', 'CN', 'BR', 'RU'], LAND = ['FR', 'DE', 'BE', 'NL', 'LU', 'CH', 'AT', 'IT', 'ES', 'PT', 'CZ', 'SK', 'HU', 'PL', 'SI', 'HR', 'DK', 'GB'];
  function mode(a, b) { const k = Globe.km(a, b), jeju = x => x.cc === 'KR' && x.la < 33.7; if (jeju(a) !== jeju(b)) return 'plane'; if (a.cc === b.cc) return k < 120 ? 'car' : WIDE.includes(a.cc) ? (k < 300 ? 'car' : 'plane') : k < 450 ? 'train' : 'plane'; return LAND.includes(a.cc) && LAND.includes(b.cc) && k < 500 ? 'train' : 'plane'; }
  // 집에서 60km 안의 사진은 "집에 있음"으로 보고, 그 사이를 한 번의 여행으로 묶는다
  function trips(shots, home, places) {
    const T = []; let cur = null; const memo = new Map(), at = p => { const k = p.la.toFixed(2) + ',' + p.ln.toFixed(2); if (!memo.has(k)) memo.set(k, city(places, p)); return memo.get(k); };
    const end = back => { if (!cur) return; const L = cur.v[cur.v.length - 1]; cur.ret = back && ms(back) - ms(L.z) <= 2 * DAY ? back : L.z; cur.d = cur.v[0].d; T.push(cur); cur = null; };
    for (const s of [...shots].sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1))) {
      if (Globe.km(s, home) <= 60) { end(s.d); continue; }
      const L = cur?.v[cur.v.length - 1]; if (L && ms(s.d) - ms(L.z) > 10 * DAY) end();
      const c = at(s); cur = cur || { v: [] }; const P = cur.v[cur.v.length - 1];
      if (P && Globe.km(P, c) < 25) { P.z = s.d; P.k++; } else cur.v.push({ ...c, d: s.d, z: s.d, k: 1 });
    }
    end(); return T;
  }
  return { read, trips, mode };
})();
