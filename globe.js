// 지구본 렌더러: WebGL2로 지구를, 2D 캔버스로 경로·라벨·비행기를 그린다.
// Globe.film(stops, opts) 은 시간표를 만들고, film.draw(ctx, t) 는 t초의 한 장면을 그린다.
const Globe = (() => {
  const BG = [23, 25, 29], ROUTE = '#2f8dff', F = 2.6, R = 6371, D = Math.PI / 180;
  const FONT = '-apple-system,"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Noto Sans CJK KR",system-ui,sans-serif';
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const vec = (la, ln) => [Math.cos(la * D) * Math.cos(ln * D), Math.cos(la * D) * Math.sin(ln * D), Math.sin(la * D)];
  const ll = v => [Math.asin(Math.max(-1, Math.min(1, v[2]))) / D, Math.atan2(v[1], v[0]) / D];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const angle = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
  const slerp = (a, b, t) => {
    const w = angle(a, b); if (w < 1e-6) return a;
    if (Math.PI - w < 1e-3) return unit(add(add(mul(a, 1 - t), mul(b, t)), mul([0, 0, 1], .01)));
    return add(mul(a, Math.sin((1 - t) * w) / Math.sin(w)), mul(b, Math.sin(t * w) / Math.sin(w)));
  };
  const km = (a, b) => Math.round(angle(vec(a.la, a.ln), vec(b.la, b.ln)) * R);
  const flag = cc => /^[A-Z]{2}$/.test(cc || '') ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt())) : '';

  // ---------- 지구 (WebGL2)
  const glc = document.createElement('canvas'); let gl, U, image, ready = false;
  const VS = '#version 300 es\nin vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
  const FS = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform vec3 c,r,u,f,bg;uniform vec2 s;uniform float cy,px;uniform sampler2D t;
void main(){vec3 d=normalize(f+r*(q.x/${F.toFixed(2)})+u*((q.y*s.y-cy)/${F.toFixed(2)}));
float b=dot(c,d),m=length(c-b*d);float disc=b*b-dot(c,c)+1.;float ed=px*max(-b,.05)/${F.toFixed(2)};
vec3 n=normalize(c+d*(-b-sqrt(max(disc,0.))));
float U1=atan(n.y,n.x)/6.2831853+.5,U2=fract(U1+.5)-.5;float x=fwidth(U1)<=fwidth(U2)+1e-5?U1:U2;
vec3 k=texture(t,vec2(x,.5-asin(clamp(n.z,-1.,1.))/3.14159265)).rgb;
float w=smoothstep(.0,.12,k.b-max(k.r,k.g));k=pow(k,vec3(mix(.92,.8,w)))*mix(1.08,1.18,w);k=mix(vec3(dot(k,vec3(.3,.59,.11))),k,mix(.74,1.12,w));
vec3 L=normalize(normalize(c)*1.2+u*.7+r*.45);float li=.42+.72*max(dot(n,L),0.);
float rim=pow(1.-max(dot(n,-d),0.),3.5);k=k*li+vec3(.2,.45,.85)*rim*.3;
float a=1.-smoothstep(1.-ed,1.+ed,m);if(b>0.)a=0.;
float halo=b<0.?exp(-max(m-1.,0.)*26.)*.20:0.;
o=vec4(mix(bg+vec3(.18,.42,.85)*halo,k,a),1.);}`;
  function start() {
    gl = glc.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return false;
    const P = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); }
    gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    U = {}; for (const n of ['c', 'r', 'u', 'f', 'bg', 's', 'cy', 'px']) U[n] = gl.getUniformLocation(P, n);
    if (image) upload(); return true;
  }
  function upload() {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    ready = true;
  }
  glc.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; });
  glc.addEventListener('webglcontextrestored', start);
  const ok = start();
  const pic = src => new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = n; i.src = src; });
  let borders = {};
  async function load() {
    if (!ok) throw Error('webgl');
    image = await pic('earth-s.jpg'); upload();
    const big = (gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 6144 ? pic('earth.jpg').then(i => { image = i; upload(); }) : Promise.resolve()).catch(() => {});
    const geo = fetch('borders.json').then(r => r.json()).then(j => {
      for (const cc in j) borders[cc] = j[cc].map(o => { const v = []; let x = 0, y = 0; for (let i = 0; i < o.length; i += 2) { x += o[i]; y += o[i + 1]; v.push(vec(y / 100, x / 100)); } return v; });
    }).catch(() => {});
    return { full: Promise.all([big, geo]) };
  }

  // ---------- 카메라
  function camera(la, ln, h, W, H, cyr = .5) {
    la = clamp(la, -78, 78); const f = vec(la, ln), e = [-Math.sin(ln * D), Math.cos(ln * D), 0], n = cross(f, e);
    const t = .62 * (1 - sm(.35, 1.9, h));
    const c = add(f, add(mul(f, h * Math.cos(t)), mul(n, -h * Math.sin(t))));
    const fw = unit(add(f, mul(c, -1))), up = cross(e, fw), cx = W / 2, cy = H * cyr, k = F * W / 2, cl = Math.hypot(...c);
    const toCam = p => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return [dot(d, e), dot(d, up), dot(d, fw)]; };
    const scr = q => [cx + q[0] / q[2] * k, cy - q[1] / q[2] * k];
    return { c, e, up, fw, W, H, cyr, h, toCam, scr,
      see(p) { // 지구에 가리면 null
        const q = toCam(p); if (q[2] < .01) return null;
        const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], dd = dot(d, d), t = -dot(c, d) / dd;
        if (t > 0 && t < .9995) { const m = add(c, mul(d, t)); if (dot(m, m) < .9996) return null; }
        return scr(q);
      },
      facing: p => dot(p, c) - 1,
      limb(p) { const a = mul(c, 1 / cl), g = dot(p, a), v = add(p, mul(a, -g)); return add(mul(a, 1 / cl), mul(unit(v), Math.sqrt(1 - 1 / (cl * cl)))); } };
  }
  function earth(x, cam) {
    const { W, H } = cam;
    if (!ready) { x.fillStyle = `rgb(${BG})`; x.fillRect(0, 0, W, H); return; }
    if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; }
    gl.viewport(0, 0, W, H);
    gl.uniform3fv(U.c, cam.c); gl.uniform3fv(U.r, cam.e); gl.uniform3fv(U.u, cam.up); gl.uniform3fv(U.f, cam.fw);
    gl.uniform3f(U.bg, ...BG.map(v => v / 255)); gl.uniform2f(U.s, 1, H / W); gl.uniform1f(U.cy, (1 - 2 * cam.cyr) * H / W); gl.uniform1f(U.px, 2 / W);
    gl.drawArrays(gl.TRIANGLES, 0, 3); x.drawImage(glc, 0, 0);
  }
  function country(x, cam, cc, a) {
    if (a <= 0 || !borders[cc]) return;
    const s = cam.W / 1080; x.save(); x.fillStyle = `rgba(24,120,140,${.42 * a})`; x.strokeStyle = `rgba(90,175,255,${.95 * a})`; x.lineWidth = 2 * s; x.lineJoin = 'round';
    for (const ring of borders[cc]) {
      const vis = ring.map(p => cam.facing(p) > 0); if (!vis.some(Boolean)) continue;
      const q = ring.map((p, i) => cam.toCam(vis[i] ? p : cam.limb(p))), N = .02, o = [];
      for (let i = 0; i < q.length; i++) { const A = q[i], B = q[(i + 1) % q.length]; if (A[2] > N) o.push(A); if ((A[2] > N) !== (B[2] > N)) { const t = (N - A[2]) / (B[2] - A[2]); o.push([0, 1, 2].map(j => mix(A[j], B[j], t))); } }
      if (o.length < 3) continue;
      x.beginPath(); for (const p of o) x.lineTo(...cam.scr(p)); x.closePath(); x.fill();
      x.beginPath(); let on = false;
      for (let i = 0; i < q.length; i++) { const seam = i && Math.abs(ring[i][1]) < 1e-3 && ring[i][0] < 0 && Math.abs(ring[i - 1][1]) < 1e-3; if (vis[i] && q[i][2] > N) { const p = cam.scr(q[i]); on && !seam ? x.lineTo(...p) : x.moveTo(...p); on = true; } else on = false; }
      x.stroke();
    }
    x.restore();
  }

  // ---------- 탈것: 위쪽이 진행 방향, 100 단위
  const V = {
    plane(x) { const g = x.createLinearGradient(-50, 0, 50, 0); g.addColorStop(0, '#cfd6de'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#aeb9c5'); x.fillStyle = g;
      x.fill(new Path2D('M-5-12L-50 17V25L-5 11ZM5-12L50 17V25L5 11Z')); x.fill(new Path2D('M-3 34L-19 47V52L0 46L19 52V47L3 34Z'));
      x.fillStyle = '#8d99a6'; x.fill(new Path2D('M-26-6h7v14h-7zM19-6h7v14h-7z')); x.fillStyle = g; x.fill(new Path2D('M0-52C5-48 7-38 7-28V22C7 36 3 48 0 50C-3 48-7 36-7 22V-28C-7-38-5-48 0-52Z'));
      x.fillStyle = '#2b3440'; x.fill(new Path2D('M-4-41Q0-45 4-41L5-37Q0-39-5-37Z')); },
    train(x) { for (const [y, h] of [[-46, 44], [2, 44]]) { x.fillStyle = '#eef2f5'; x.beginPath(); x.roundRect(-12, y, 24, h, y < 0 ? [12, 12, 3, 3] : [3, 3, 8, 8]); x.fill(); x.fillStyle = '#2f8dff'; x.fillRect(-12, y + 14, 4, h - 18); x.fillRect(8, y + 14, 4, h - 18); x.fillStyle = '#b8c3ce'; x.fillRect(-5, y + 16, 10, h - 22); } x.fillStyle = '#2b3440'; x.beginPath(); x.roundRect(-8, -42, 16, 8, 4); x.fill(); },
    car(x) { x.fillStyle = '#ff6a55'; x.beginPath(); x.roundRect(-17, -34, 34, 68, 12); x.fill(); x.fillStyle = '#26303b'; x.beginPath(); x.roundRect(-13, -16, 26, 12, 4); x.fill(); x.beginPath(); x.roundRect(-12, 17, 24, 8, 3); x.fill(); x.fillStyle = '#ff8b7a'; x.fillRect(-12, -3, 24, 19); x.fillStyle = '#fff3c4'; x.fillRect(-14, -33, 7, 4); x.fillRect(7, -33, 7, 4); },
    ship(x) { x.fillStyle = '#f4f6f8'; x.fill(new Path2D('M0-50C14-34 17-18 17 0V38Q17 46 9 46H-9Q-17 46-17 38V0C-17-18-14-34 0-50Z')); x.fillStyle = '#b98654'; x.fill(new Path2D('M0-40C9-28 12-16 12 0V36H-12V0C-12-16-9-28 0-40Z')); x.fillStyle = '#fff'; x.fillRect(-9, -8, 18, 36); x.fillStyle = '#2f8dff'; x.fillRect(-5, 8, 10, 11); },
  }; V.walk = x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fill(); x.fillStyle = ROUTE; x.beginPath(); x.moveTo(0, -11); x.lineTo(9, 9); x.lineTo(0, 4); x.lineTo(-9, 9); x.fill(); };

  function text(x, s, px, py, size, o = {}) { x.font = `${o.w || 700} ${size}px ${FONT}`; x.textAlign = o.al || 'center'; x.textBaseline = 'middle'; x.globalAlpha = clamp(o.a ?? 1); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = size * .3; x.fillStyle = o.c || '#fff'; if (o.max) { let k = x.measureText(s).width; if (k > o.max) x.font = `${o.w || 700} ${size * o.max / k}px ${FONT}`; } x.fillText(s, px, py); x.shadowBlur = 0; x.globalAlpha = 1; }
  const TINT = ['38,120,92', '92,72,160', '170,92,60', '44,104,168', '150,62,96', '110,120,44'];
  function label(x, st, p, a, s, tint) {
    if (a <= .01 || !p) return; const z = 34 * s, t = [flag(st.cc), st.n].filter(Boolean).join(' '); if (!t) return;
    x.save(); x.globalAlpha = a; x.font = `700 ${z}px ${FONT}`; const w = x.measureText(t).width + 26 * s, h = 54 * s, y = p[1] - 56 * s;
    x.fillStyle = `rgba(${TINT[tint % 6]},.78)`; x.beginPath(); x.roundRect(p[0] - w / 2, y - h / 2, w, h, 10 * s); x.fill(); x.restore();
    text(x, t, p[0], y + 1 * s, z, { a });
  }
  function dotAt(x, p, s, a = 1) { if (!p) return; x.globalAlpha = a; x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(p[0], p[1], 9 * s, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 4.5 * s, 0, 7); x.fill(); x.globalAlpha = 1; }
  function ring(x, p, s, q) { if (!p || q <= 0 || q >= 1) return; x.globalAlpha = 1 - q; x.strokeStyle = '#fff'; x.lineWidth = 4 * s; x.beginPath(); x.ellipse(p[0], p[1], (10 + 34 * q) * s, (8 + 28 * q) * s, 0, 0, 7); x.stroke(); x.globalAlpha = 1; }

  // ---------- 경로
  function route(stops) {
    const S = []; for (const t of stops) { const L = S[S.length - 1]; if (L && km(L, t) < 2) { if (t.memo && !L.memo) L.memo = t.memo; continue; } S.push({ ...t, v: vec(t.la, t.ln) }); }
    const seen = {}, legs = [];
    for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], w = angle(a.v, b.v), k = [a.n, b.n].sort().join('|'), gap = !!b.j, r = gap ? 1 : seen[k] = (seen[k] || 0) + 1, air = (b.m || 'plane') === 'plane';
      const peak = air ? Math.min(.24, w * .13) * (1 + .16 * (r - 1)) : .0015, side = unit(cross(a.v, b.v).map((v, j) => v + (j === 2 ? 1e-9 : 0))), off = (r - 1) * Math.min(.012, w * .05);
      const at = t => { const q = 4 * t * (1 - t); return mul(unit(add(slerp(a.v, b.v, t), mul(side, off * q))), 1 + peak * q); };
      const n = Math.ceil(clamp(w * 60, 16, 110)), pts = []; for (let j = 0; j <= n; j++) pts.push(at(j / n));
      legs.push({ a, b, w, at, pts, air, gap, km: gap ? 0 : Math.round(w * R), m: b.m || 'plane' }); }
    const uniq = []; for (const t of S) if (!uniq.some(u => u.n === t.n && u.cc === t.cc)) uniq.push(t);
    return { S, legs, uniq, stats: { places: uniq.length, moves: legs.filter(l => !l.gap).length, countries: new Set(S.map(t => t.cc)).size, km: legs.reduce((n, l) => n + l.km, 0) } };
  }
  function line(x, cam, leg, upto = 1) {
    if (leg.gap) return;
    const s = cam.W / 1080, n = leg.pts.length - 1, e = upto * n; x.beginPath(); let on = false;
    for (let i = 0; i <= Math.floor(e); i++) { const p = cam.see(leg.pts[i]); if (p) { on ? x.lineTo(...p) : x.moveTo(...p); on = true; } else on = false; }
    if (upto < 1) { const p = cam.see(leg.at(upto)); if (p) on ? x.lineTo(...p) : x.moveTo(...p); }
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,20,50,.7)'; x.lineWidth = 9 * s; x.stroke(); x.strokeStyle = ROUTE; x.lineWidth = 5 * s; x.stroke();
  }
  function crowd(x, cam, rt, mem, a = 1, keep = []) { // 겹치지 않게 라벨 배치
    const s = cam.W / 1080, box = [...keep];
    rt.uniq.forEach((t, i) => { const p = cam.facing(t.v) > .12 ? cam.see(mul(t.v, 1.001)) : null; dotAt(x, p, s, a); let on = 0;
      if (p) { x.font = `700 ${34 * s}px ${FONT}`; const w = x.measureText('MM ' + t.n).width / 2 + 14 * s, b = [p[0] - w, p[1] - 86 * s, p[0] + w, p[1] - 22 * s]; if (b[0] > 0 && b[2] < cam.W && !box.some(o => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) { box.push(b); on = 1; } }
      mem[i] = (mem[i] || 0) + (on - (mem[i] || 0)) * .14; if (p) label(x, t, p, mem[i] * a, s, i); });
  }
  const nf = n => Math.round(n).toLocaleString('ko-KR');
  function md(d) { const m = /^\d+-(\d+)-(\d+)/.exec(d || ''); return m ? `${+m[1]}월 ${+m[2]}일` : ''; }

  function film(stops, o) {
    const rt = route(stops), { S, legs, stats } = rt, name = o.country, hm = legs.map(l => clamp(l.w * 1.25, .14, 2));
    const hc = S.map((_, i) => clamp(Math.min(hm[i - 1] ?? 9, hm[i] ?? 9), .14, .55));
    let T = 0; const seg = [], put = (k, d, i) => { seg.push({ k, d, i, t: T }); T += d; }, sp = o.speed || 1;
    const raw = legs.map(l => clamp(1 + l.w * 1.25, 1.15, 3.1) * (l.gap ? .6 : 1)), stay = i => (S[i].memo ? 1.3 : .45) * sp, sum = legs.reduce((n, _, i) => n + raw[i] * sp + stay(i + 1), 0), fit = sum > 80 ? Math.max(.45, 80 / sum) : 1;
    put('intro', 2.4); if (S[0]?.memo) put('stay', 1.2 * sp, 0);
    legs.forEach((l, i) => { put('leg', raw[i] * sp * fit, i); put('stay', Math.max(.3, stay(i + 1) * (S[i + 1].memo ? 1 : fit)), i + 1); });
    put('outro', 6.5);
    const mid = S.length ? ll(unit(add(S.reduce((v, t) => add(v, t.v), [0, 0, 0]), [1e-6, 0, 0]))) : [20, 127];
    const mem = [], tintOf = t => rt.uniq.findIndex(u => u.n === t.n && u.cc === t.cc);
    const fresh = i => i === 0 || S[i].cc !== S[i - 1].cc;
    function draw(x, t) {
      const W = x.canvas.width, H = x.canvas.height, s = W / 1080; if (!S.length) return;
      let g = seg[seg.length - 1]; for (const q of seg) if (t < q.t + q.d) { g = q; break; } const p = clamp((t - g.t) / g.d);
      const title = (i, a, c = 1) => { const n = [...name(S[i].cc)], f = flag(S[i].cc); text(x, [f, n.slice(0, Math.ceil(n.length * c)).join('')].filter(Boolean).join(' '), W / 2, H * .87, 58 * s, { a, max: W * .9 }); };
      const memo = (i, a) => S[i].memo && text(x, S[i].memo, W / 2, H * (fresh(i) ? .932 : .9), 34 * s, { a, w: 500, max: W * .9 });
      if (g.k === 'intro') {
        const e = sm(0, 1, p), a = S[0], h = Math.exp(mix(Math.log(4.2), Math.log(hc[0] < .3 ? .55 : hc[0] * 1.6), e)), cam = camera(mix(a.la * .5, a.la, e), a.ln - 38 * (1 - e), h, W, H);
        earth(x, cam); const q = cam.see(mul(a.v, 1.001)); dotAt(x, q, s, sm(.2, .4, p)); label(x, a, q, sm(.25, .45, p), s, 0);
        text(x, o.title, W / 2, H * .085, 72 * s, { a: sm(0, .12, p) * (1 - sm(.78, .97, p)) }); title(0, sm(.35, .5, p) , sm(.3, .6, p)); return;
      }
      const h0 = hc[0] < .3 ? .55 : hc[0] * 1.6, HC = i => i === 0 ? h0 : hc[i];
      if (g.k === 'outro') {
        const a = S[S.length - 1], e = sm(0, .3, p); let dl = ((mid[1] - a.ln + 540) % 360) - 180;
        const cam = camera(mix(a.la, clamp(mid[0], -35, 45), e), a.ln + dl * e + (t - g.t - 1.2) * 16 * sm(.1, .4, p) - 26 * e, Math.exp(mix(Math.log(HC(S.length - 1)), Math.log(3.3), e)), W, H, mix(.5, .455, e));
        earth(x, cam); for (const l of legs) line(x, cam, l); crowd(x, cam, rt, mem, 1, p > .25 ? [[W * .3, 0, W * .7, H * .062 + 40 * s]] : []);
        text(x, o.title, W / 2, H * .062, 72 * s, { a: sm(.3, .42, p) });
        const c = sm(.25, .62, p), A = sm(.22, .34, p); [['장소', stats.places], ['이동', stats.moves], ['국가', stats.countries], ['km', stats.km]].forEach(([k, v], i) => { const X = W * [.12, .33, .54, .81][i], Y = H * (H > W ? .8 : .845); text(x, nf(v * c), X, Y, (i === 3 ? 66 : 78) * s, { a: A }); text(x, k, X, Y + 62 * s, 30 * s, { a: A * .85, w: 600 }); }); return;
      }
      if (g.k === 'stay') {
        const i = g.i, a = S[i], cam = camera(a.la, a.ln, HC(i), W, H); earth(x, cam); if (i && fresh(i)) country(x, cam, a.cc, 1);
        for (let j = 0; j < i; j++) line(x, cam, legs[j]); for (let j = 0; j < i; j++) dotAt(x, cam.see(mul(S[j].v, 1.001)), s);
        const q = cam.see(mul(a.v, 1.001)); dotAt(x, q, s); ring(x, q, s, clamp((t - g.t) / .9)); label(x, a, q, 1, s, tintOf(a)); if (fresh(i)) title(i, 1);
        if (i) text(x, [md(a.d), legs[i - 1].gap ? '' : '+' + nf(legs[i - 1].km) + ' km'].filter(Boolean).join('  ·  '), W / 2, H * .64, 32 * s, { w: 600 }); memo(i, sm(0, .15, p) * (i < S.length - 1 || 1)); return;
      }
      const i = g.i, l = legs[i], e = p * p * p * (p * (p * 6 - 15) + 10), pos = l.at(e), [la, ln] = ll(unit(pos));
      const b = mix(Math.log(HC(i)), Math.log(hc[i + 1]), e), h = Math.exp(b + Math.max(0, Math.log(hm[i]) - b) * Math.pow(Math.sin(Math.PI * clamp(p)), 1.1)), cam = camera(la, ln, h, W, H);
      earth(x, cam); if (i && fresh(i)) country(x, cam, l.a.cc, 1 - sm(.05, .4, p)); if (fresh(i + 1)) country(x, cam, l.b.cc, sm(.6, .92, p));
      for (let j = 0; j < i; j++) line(x, cam, legs[j]); line(x, cam, l, e);
      for (let j = 0; j <= i; j++) dotAt(x, cam.see(mul(S[j].v, 1.001)), s);
      const A = cam.see(mul(l.a.v, 1.001)), B = cam.see(mul(l.b.v, 1.001)); dotAt(x, B, s, sm(.45, .6, p));
      label(x, l.a, A, 1 - sm(.3, .55, p), s, tintOf(l.a)); label(x, l.b, B, sm(.5, .72, p), s, tintOf(l.b));
      const P = cam.see(pos), P2 = cam.see(l.at(Math.min(1, e + .004))), P1 = cam.see(l.at(Math.max(0, e - .004)));
      if (P && P1 && P2 && !l.gap) { const r = Math.atan2(P2[1] - P1[1], P2[0] - P1[0]) + Math.PI / 2, z = 1.18 * s * sm(0, .1, p) * (1 - sm(.93, 1, p)), sh = l.air && cam.see(mul(unit(pos), 1.001));
        if (z > .01) { if (sh) { x.save(); x.translate(sh[0] + 6 * s, sh[1] + 10 * s); x.rotate(r); x.scale(z * .9, z * .9); x.globalAlpha = .28; x.fillStyle = '#000'; x.fill(new Path2D('M0-50L7-10L48 20L7 12L5 36L18 48L0 45L-18 48L-5 36L-7 12L-48 20L-7-10Z')); x.restore(); }
          x.save(); x.translate(...P); x.rotate(r); x.scale(z, z); (V[l.m] || V.plane)(x); x.restore(); } }
      const f0 = 1 - sm(.05, .25, p); if (fresh(i)) title(i, f0); memo(i, f0); if (fresh(i + 1)) title(i + 1, sm(.5, .6, p), sm(.5, .8, p));
      if (!l.gap) text(x, '+' + nf(l.km * e) + ' km', W / 2, H * .64, 32 * s, { a: sm(.12, .25, p), w: 600 });
    }
    return { draw, length: T, stats };
  }
  // 대기 화면: 천천히 도는 지구
  function idle(stops) { const rt = route(stops), mem = [], c = rt.S.length ? ll(unit(add(rt.S.reduce((v, t) => add(v, t.v), [0, 0, 0]), [1e-6, 0, 0]))) : [25, 127];
    return { lng: c[1] - 20, lat: clamp(c[0], -30, 45), draw(x, lat, lng) { const W = x.canvas.width, H = x.canvas.height, cam = camera(lat, lng, 2.35, W, H); earth(x, cam); for (const l of rt.legs) line(x, cam, l); crowd(x, cam, rt, mem); } }; }
  return { load, film, idle, route, km, flag, ok };
})();
