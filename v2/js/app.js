(() => {
const $ = s => document.querySelector(s);
const audio = $('#audio');
let activeKey = '';
let PLAYED = new Set(), HIST = [];
let SONGS = [], cur = 0, shuffle = false, lineEls = [], lineData = [], activeLine = -1, gaps = [], activeGap = -1;
let actx, analyser, freq, srcNode;

/* ---------- tabs ---------- */
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  const tid = b.dataset.tab;
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === tid));
  history.replaceState(null, '', '#' + b.dataset.tab);
  document.querySelectorAll('.ah video').forEach(v => v.pause());
  window.scrollTo({top: 0, behavior: 'smooth'});
});
let startTab = location.hash.slice(1);
const STARTER = ['come-and-take-it', 'v2-hold-the-door', 'not-mine', 'spare-let-your-ego-breathe', 'v2-spoilers', 'fight-me', 'v2-day-fourteen', 'noon', 'v2-not-her', 'day-off', 'send', 'let-you-win', 'born-for-the-crown', 'rematch', 'thin-ice'];
const FILT = { type: startTab === 'spares' ? 'All' : 'Begin here', spares: startTab === 'spares' || localStorage.getItem('encSpares') === '1', style: 'All', q: '', sort: 'order', view: localStorage.getItem('encView') || 'list' };
if (startTab === 'spares') { localStorage.setItem('encSpares', '1'); startTab = 'music'; history.replaceState(null, '', '#music'); }
if (startTab) { const b = document.querySelector(`.tab[data-tab="${startTab}"]`); if (b) b.click(); }

/* ---------- animated sky ---------- */
const sky = $('#sky'), sc = sky.getContext('2d');
let W, H, motes = [], level = 0;
function resize() { W = sky.width = innerWidth * devicePixelRatio; H = sky.height = innerHeight * devicePixelRatio; }
addEventListener('resize', resize); resize();
const hues = [330, 280, 210, 45, 300];
for (let i = 0; i < 110; i++) motes.push(newMote(true));
function newMote(init) {
  const petal = Math.random() < .28;
  return { x: Math.random() * W, y: init ? Math.random() * H : H + 20, r: (petal ? 5 : 1) + Math.random() * (petal ? 6 : 2.6),
    vy: -(.15 + Math.random() * .55), vx: (Math.random() - .5) * .3, h: hues[Math.random() * hues.length | 0],
    a: Math.random() * Math.PI * 2, va: (Math.random() - .5) * .02, tw: Math.random() * 6, petal };
}
let t0 = performance.now();
function drawSky(now) {
  const t = (now - t0) / 1000;
  const g = sc.createLinearGradient(0, 0, W * .4, H);
  g.addColorStop(0, '#2a1a5e'); g.addColorStop(.45, '#4a2a7a'); g.addColorStop(.8, '#7a3a7e'); g.addColorStop(1, '#c0608a');
  sc.fillStyle = g; sc.fillRect(0, 0, W, H);
  // aurora ribbons
  sc.globalCompositeOperation = 'screen';
  for (let k = 0; k < 3; k++) {
    sc.beginPath();
    const base = H * (.22 + k * .16), amp = H * (.05 + .02 * k) * (1 + level * .8);
    sc.moveTo(0, base);
    for (let x = 0; x <= W; x += W / 40) sc.lineTo(x, base + Math.sin(x / W * 6 + t * (.15 + k * .07) + k) * amp + Math.sin(x / W * 13 - t * .2) * amp * .3);
    sc.lineTo(W, base + H * .25); sc.lineTo(0, base + H * .25); sc.closePath();
    const ag = sc.createLinearGradient(0, base - amp, 0, base + H * .25);
    const col = ['159,212,255', '255,158,207', '183,155,255'][k];
    ag.addColorStop(0, `rgba(${col},${.16 + level * .12})`); ag.addColorStop(1, `rgba(${col},0)`);
    sc.fillStyle = ag; sc.fill();
  }
  for (const m of motes) {
    m.y += m.vy * devicePixelRatio * (1 + level * 1.5); m.x += m.vx * devicePixelRatio + Math.sin(t + m.tw) * .2; m.a += m.va;
    if (m.y < -20) Object.assign(m, newMote(false));
    const tw = .5 + .5 * Math.sin(t * 2 + m.tw);
    sc.save(); sc.translate(m.x, m.y); sc.rotate(m.a);
    if (m.petal) {
      sc.fillStyle = `hsla(${m.h},90%,82%,${.35 + tw * .3})`;
      sc.beginPath(); sc.ellipse(0, 0, m.r * devicePixelRatio, m.r * .55 * devicePixelRatio, 0, 0, Math.PI * 2); sc.fill();
    } else {
      const rr = m.r * devicePixelRatio * (1 + level);
      const rg = sc.createRadialGradient(0, 0, 0, 0, 0, rr * 4);
      rg.addColorStop(0, `hsla(${m.h},100%,92%,${.7 * tw + .2})`); rg.addColorStop(1, `hsla(${m.h},100%,80%,0)`);
      sc.fillStyle = rg; sc.beginPath(); sc.arc(0, 0, rr * 4, 0, Math.PI * 2); sc.fill();
    }
    sc.restore();
  }
  sc.globalCompositeOperation = 'source-over';
}

/* ---------- stage visualizer ---------- */
const viz = $('#viz'), vc = viz.getContext('2d'), glow = document.querySelector('.stage-glow');
function drawViz() {
  const r = viz.getBoundingClientRect();
  if (viz.width !== (r.width * devicePixelRatio | 0)) { viz.width = r.width * devicePixelRatio; viz.height = r.height * devicePixelRatio; }
  const w = viz.width, h = viz.height; vc.clearRect(0, 0, w, h);
  if (!analyser) { level *= .95; return; }
  analyser.getByteFrequencyData(freq);
  let sum = 0; for (let i = 2; i < 40; i++) sum += freq[i]; level = level * .8 + (sum / 38 / 255) * .2;
  glow.style.opacity = .15 + level * .7;
  const n = 64, bw = w / n;
  vc.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const v = freq[Math.floor(i * 1.6) + 1] / 255, bh = v * v * h * .32;
    const x = i * bw, g = vc.createLinearGradient(0, h, 0, h - bh);
    g.addColorStop(0, 'rgba(255,184,224,.55)'); g.addColorStop(1, 'rgba(159,212,255,0)');
    vc.fillStyle = g; vc.fillRect(x + bw * .25, h - bh, bw * .5, bh);
  }
  vc.globalCompositeOperation = 'source-over';
}

function loop(now) { drawSky(now); drawViz(); syncLyrics(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

function initAudioGraph() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    srcNode = actx.createMediaElementSource(audio);
    analyser = actx.createAnalyser(); analyser.fftSize = 256; freq = new Uint8Array(analyser.frequencyBinCount);
    srcNode.connect(analyser); analyser.connect(actx.destination);
  } catch (e) { analyser = null; }
}

/* ---------- player ---------- */
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
const stage = $('#stage'), art = $('#stageArt'), vid = $('#stageVid');
let animOff = localStorage.getItem('encAnimOff') === '1';
function setAnim() {
  stage.classList.toggle('anim-off', animOff);
  $('#animBtn').textContent = animOff ? '▶ Animation' : '❚❚ Animation';
  $('#animBtn').classList.toggle('on', animOff);
  if (animOff) vid.pause(); else if (vid.src) vid.play().catch(() => {});
}
$('#animBtn').onclick = e => { e.stopPropagation(); animOff = !animOff; localStorage.setItem('encAnimOff', animOff ? '1' : '0'); setAnim(); };
setAnim();
let FAVS = new Set(JSON.parse(localStorage.getItem('encFavs') || '[]'));
const saveFavs = () => localStorage.setItem('encFavs', JSON.stringify([...FAVS]));
let VIEW = [];
let repeat = localStorage.getItem('encRepeat') || 'off';

function load(i, autoplay) {
  cur = (i + SONGS.length) % SONGS.length; PLAYED.add(cur); if (HIST[HIST.length - 1] !== cur) HIST.push(cur); if (HIST.length > 200) HIST.shift();
  const s = SONGS[cur];
  audio.src = `../audio/${s.id}.mp3`;
  art.src = `../img/${s.art}.jpg`;
  $('#ambient').style.backgroundImage = `url(../img/${s.art}.jpg)`;
  if (s.video) { vid.src = `../video/${s.video}.mp4`; vid.load(); stage.classList.add('has-video'); if (!animOff) vid.play().catch(() => {}); }
  else { vid.removeAttribute('src'); vid.load(); stage.classList.remove('has-video'); }
  $('#nowTitle').textContent = s.title; syncFavBtn(); setMeta(s);
  $('#nowSinger').textContent = s.singer;
  $('#nowGenre').textContent = s.genre;
  const sb = $('#secretBox'); sb.classList.remove('open');
  sb.innerHTML = s.secret ? `<b>Secret:</b> ${s.secret}` + (s.spare ? `<small class="spare-warn">Spare song: this secret may not match the story.</small>` : '') : (s.feel ? `<b>Feels like:</b> ${s.feel}` : '');
  $('#secretBtn').style.display = sb.innerHTML ? '' : 'none';
  $('#secretBtn').textContent = s.secret ? 'Reveal the secret' : 'What it feels like';
  buildLyrics(s);
  document.querySelectorAll('#tracks .track, #ahSongs .track').forEach(t => t.classList.toggle('playing', +t.dataset.i === cur));
  document.title = `${s.title} · Encore Academy`;
  if (autoplay) play();
}
function play() { document.querySelectorAll('.ah video').forEach(v => v.pause()); initAudioGraph(); if (actx && actx.state === 'suspended') actx.resume(); audio.play().catch(() => {}); }
/* keep the sound output closed while nothing plays (an always-open audio output hums on some speakers) */
audio.addEventListener('pause', () => { setTimeout(() => { if (audio.paused && actx && actx.state === 'running') actx.suspend(); }, 300); });
audio.addEventListener('play', () => { if (actx && actx.state === 'suspended') actx.resume(); });
$('#playBtn').onclick = () => audio.paused ? play() : audio.pause();
audio.onplay = () => { $('#playBtn').textContent = '❚❚'; };
audio.onpause = () => { $('#playBtn').textContent = '▶'; };
$('#prevBtn').onclick = () => audio.currentTime > 4 ? (audio.currentTime = 0) : (() => {
  if (shuffle && HIST.length > 1) { HIST.pop(); const back = HIST.pop(); load(back, true); return; }
  const g = grpIdx(); const p = g.indexOf(cur); load(g[(p - 1 + g.length) % g.length], true); })();
$('#nextBtn').onclick = () => next();
function grpIdx() {
  if (VIEW.includes(cur)) return VIEW;
  const sp = !!(SONGS[cur] && SONGS[cur].spare), af = !!(SONGS[cur] && SONGS[cur].after); return SONGS.map((s, i) => i).filter(i => !!SONGS[i].spare === sp && !!SONGS[i].after === af);
}
function next(auto) {
  const g = grpIdx(), p = g.indexOf(cur);
  if (shuffle) {
    // real shuffle: every song in the list plays once before anything repeats
    let o = g.filter(i => i !== cur && !PLAYED.has(i));
    if (!o.length) { if (auto && repeat === 'off') { audio.currentTime = 0; return; } PLAYED = new Set([cur]); o = g.filter(i => i !== cur); }
    load(o.length ? o[Math.floor(Math.random() * o.length)] : cur, true); return;
  }
  if (auto && repeat === 'off' && p === g.length - 1) { audio.currentTime = 0; return; }
  load(g[(p + 1) % g.length], true);
}
audio.onended = () => { if (repeat !== 'one') next(true); };
function setRepeat() {
  const b = $('#loopBtn'); audio.loop = repeat === 'one';
  b.classList.toggle('on', repeat !== 'off'); b.classList.toggle('one', repeat === 'one');
  b.title = repeat === 'off' ? 'Repeat: off' : repeat === 'all' ? 'Repeat: whole list' : 'Repeat: this song';
}
$('#loopBtn').onclick = () => { repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off'; localStorage.setItem('encRepeat', repeat); setRepeat(); };
setRepeat();
$('#shufBtn').onclick = e => { shuffle = !shuffle; e.currentTarget.classList.toggle('on', shuffle); PLAYED = new Set([cur]); HIST = [cur]; };
$('#secretBtn').onclick = () => $('#secretBox').classList.toggle('open');
audio.onloadedmetadata = () => { $('#tDur').textContent = fmt(audio.duration); estimateTimes(); };
audio.ontimeupdate = () => {
  $('#tCur').textContent = fmt(audio.currentTime);
  const p = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
  $('#seekFill').style.width = p + '%'; $('#seekKnob').style.left = p + '%';
};
const seek = $('#seek');
function seekTo(e) { const r = seek.getBoundingClientRect(); const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; if (audio.duration) audio.currentTime = Math.max(0, Math.min(1, x / r.width)) * audio.duration; }
let dragging = false;
seek.addEventListener('pointerdown', e => { dragging = true; seekTo(e); });
addEventListener('pointermove', e => dragging && seekTo(e));
addEventListener('pointerup', () => dragging = false);
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('.lb.open, #lb.open')) return;
  if (!$('#music').classList.contains('active') && !document.fullscreenElement) return;
  if (e.code === 'Space') { e.preventDefault(); $('#playBtn').click(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); $('#nextBtn').click(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); $('#prevBtn').click(); }
});
/* keyboard media keys (⏮ ⏯ ⏭) and the system's Now Playing controls */
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession, H = (k, f) => { try { ms.setActionHandler(k, f); } catch (e) {} };
  H('nexttrack', () => $('#nextBtn').click()); H('previoustrack', () => $('#prevBtn').click());
  H('play', () => { if (audio.paused) $('#playBtn').click(); }); H('pause', () => { if (!audio.paused) $('#playBtn').click(); });
  H('seekto', d => { audio.currentTime = d.seekTime; });
}
function setMeta(s) { if (!('mediaSession' in navigator) || !window.MediaMetadata) return; navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.singer, album: 'I Became the Doomed Extra at Encore Academy', artwork: [{ src: `../img/th/${s.art}.jpg`, sizes: '360x360', type: 'image/jpeg' }] }); }
$('#fsPrev').onclick = e => { e.stopPropagation(); $('#prevBtn').click(); };
$('#fsNext').onclick = e => { e.stopPropagation(); $('#nextBtn').click(); };
function syncFavBtn() { const s = SONGS[cur], b = $('#favBtn'); if (!s || !b) return; const on = FAVS.has(s.id); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.title = on ? 'Remove from My playlist' : 'Add to My playlist'; }
$('#favBtn').onclick = () => { const s = SONGS[cur]; if (!s) return; FAVS.has(s.id) ? FAVS.delete(s.id) : FAVS.add(s.id); saveFavs(); syncFavBtn(); buildTracks(); };
if (localStorage.getItem('encLvOff') !== '1') { stage.classList.add('lyric-mode'); $('#lvBtn').classList.add('on'); } /* visualizer + lyrics on by default */
$('#lvBtn').onclick = e => { const on = stage.classList.toggle('lyric-mode'); e.currentTarget.classList.toggle('on', on); localStorage.setItem('encLvOff', on ? '0' : '1'); };
$('#fsBtn').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else { stage.requestFullscreen?.(); stage.classList.add('lyric-mode'); $('#lvBtn').classList.add('on'); }
};

/* ---------- lyrics ---------- */
function esc(s) { return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]); }
function buildLyrics(s) {
  const box = $('#lyrics'); box.innerHTML = ''; lineEls = []; lineData = []; activeLine = -1; gaps = []; activeGap = -1;
  if (!s.lines.length) { box.innerHTML = '<div class="empty">Instrumental</div>'; $('#syncNote').textContent = ''; return; }
  let sawTag = false;
  for (const ln of s.lines) {
    if (ln.tag) { sawTag = true; }
    if (ln.tag) { const d = document.createElement('div'); d.className = 'ltag' + (ln.v ? ' v' + ln.v : ''); d.textContent = ln.tag; box.appendChild(d); continue; }
    const d = document.createElement('div'); d.className = 'lyric' + (ln.v ? ' v' + ln.v : '');
    const words = ln.l.split(/\s+/);
    d.innerHTML = words.map(w => `<span class="w">${esc(w)}</span> `).join('');
    const idx = lineData.length;
    d.onclick = () => { if (lineData[idx].t != null) { audio.currentTime = Math.max(0, lineData[idx].t - .15); if (audio.paused) play(); } };
    if (ln.skip) d.classList.add('unsung');
    if (ln.ov) d.classList.add('ov');
    box.appendChild(d); lineEls.push(d); lineData.push({ ...ln, n: words.length, sec: sawTag }); sawTag = false;
  }
  $('#syncNote').textContent = s.synced ? '· follows the song' : '· timing is approximate';
  if (s.synced) buildGaps();
}
const GAP = 3, HOLD = 0.6, LAG = 0;
function gapEl(v) { const d = document.createElement('div'); d.className = 'lgap' + (v ? ' v' + v : ''); d.innerHTML = '<i></i><i></i><i></i>'; return d; }
function buildGaps() {
  gaps = []; activeGap = -1;
  const idx = lineData.map((l, i) => i).filter(i => lineData[i].t != null);
  if (!idx.length) return;
  const first = lineData[idx[0]];
  if (first.t > GAP) { const el = gapEl(first.v); let at = lineEls[idx[0]]; while (at.previousElementSibling && at.previousElementSibling.classList.contains('ltag')) at = at.previousElementSibling; at.before(el); gaps.push({ start: 0, end: first.t, el }); }
  for (let q = 0; q < idx.length; q++) {
    const i = idx[q], L = lineData[i], N = lineData[idx[q + 1]];
    const end = (L.e ?? L.t + 2) + HOLD;
    if (!N) { const el = gapEl(L.v); lineEls[i].after(el); gaps.push({ start: end, end: 1e9, el }); continue; }
    const gap = N.t - end;
    // dots only for real music breaks: a long pause, or a pause where a new section starts
    if (gap > 7 || (N.sec && gap > 3)) { const el = gapEl(N.v); let at = lineEls[idx[q + 1]]; while (at.previousElementSibling && at.previousElementSibling.classList.contains('ltag')) at = at.previousElementSibling; at.before(el); gaps.push({ start: end, end: N.t, el }); }
  }
}
// fallback when a song has no measured timings
function estimateTimes() {
  const s = SONGS[cur]; if (s.synced || !lineData.length || !audio.duration) return;
  const start = audio.duration * .07, end = audio.duration * .93;
  const total = lineData.reduce((a, l) => a + l.n + 3, 0); let acc = 0;
  lineData.forEach(l => { l.t = start + (acc / total) * (end - start); acc += l.n + 3; l.e = start + (acc / total) * (end - start); });
}
/* smooth clock: the browser only updates currentTime in steps, so glide between them */
let clkBase = 0, clkAt = 0;
function smoothTime() {
  const ct = audio.currentTime, now = performance.now();
  if (audio.paused || audio.seeking) { clkBase = ct; clkAt = now; return ct; }
  const guess = clkBase + (now - clkAt) / 1000 * (audio.playbackRate || 1);
  if (ct !== clkBase && Math.abs(ct - guess) > 0.25) { clkBase = ct; clkAt = now; return ct; }
  if (ct > guess) { clkBase = ct; clkAt = now; return ct; }
  return guess;
}
function ovSwap(html) {
  const c = $('#ovCur'); c.innerHTML = html; c.classList.remove('ov-in'); void c.offsetWidth; c.classList.add('ov-in');
  const n = $('#ovNext'); n.classList.remove('ov-in'); void n.offsetWidth; n.classList.add('ov-in');
}
function lyrScroll(el) { const box = $('#lyrics'); box.scrollTo({ top: el.offsetTop - box.clientHeight * .4, behavior: 'smooth' }); }
function syncLyrics() {
  if (!lineData.length) return;
  const t = smoothTime() - (SONGS[cur].synced ? LAG : 0);
  const g = gaps.findIndex(x => t >= x.start && t < x.end);
  if (g !== activeGap) {
    if (activeGap >= 0) gaps[activeGap].el.classList.remove('cur');
    activeGap = g;
    if (g >= 0) {
      const el = gaps[g].el; el.classList.add('cur');
      lineEls.forEach(e => { if (e.classList.contains('cur')) { e.classList.remove('cur'); e.classList.add('past'); e.querySelectorAll('.w').forEach(w => w.classList.add('sung')); } });
      lyrScroll(el);
      ovSwap('<span class="ovgap"><i></i><i></i><i></i></span>');
      $('#lyricOverlay').dataset.v = '';
      const nx = lineData.find(l => l.t >= gaps[g].end - .2);
      $('#ovNext').textContent = nx ? nx.l : '';
    } else { activeLine = -2; }
  }
  if (g >= 0) {
    const G = gaps[g], span = Math.min(G.end, audio.duration || G.end) - G.start;
    const prog = span > 0 && span < 1e8 ? (t - G.start) / span : 0;
    G.el.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', prog > (i + 1) / 4));
    document.querySelectorAll('.ovgap i').forEach((d, i) => d.classList.toggle('on', prog > (i + 1) / 4));
    return;
  }
  let k = -1;
  for (let i = 0; i < lineData.length; i++) { if (lineData[i].ov) continue; if (lineData[i].t != null && lineData[i].t <= t + .05) k = i; else if (lineData[i].t > t) break; }
  // lines sung at the same time as line k (echoes / second voice) light up together with it
  const grp = []; if (k >= 0) { grp.push(k); for (let j = k + 1; j < lineData.length && lineData[j].ov; j++) grp.push(j); }
  // a line whose singing runs into the next one stays lit until it really ends
  if (k > 0) for (let j = k - 1; j >= Math.max(0, k - 3); j--) { const P = lineData[j]; if (P.t != null && !P.ov && P.e != null && t < P.e && P.e > lineData[k].t + .2) grp.unshift(j); }
  const gkey = grp.join(',');
  if (k !== activeLine || gkey !== activeKey) {
    activeKey = gkey;
    lineEls.forEach(el => { if (el.classList.contains('cur')) { el.classList.remove('cur'); el.classList.add('past'); el.querySelectorAll('.w').forEach(w => w.classList.add('sung')); } });
    const last = grp.length ? grp[grp.length - 1] : k;
    lineEls.forEach((el, i) => { el.classList.toggle('past', i < k); if (i > last) { el.classList.remove('cur'); el.querySelectorAll('.w').forEach(w => w.classList.remove('sung')); } });
    activeLine = k;
    if (k >= 0) {
      grp.forEach(j => { lineEls[j].classList.add('cur'); lineEls[j].classList.remove('past'); lineEls[j].querySelectorAll('.w').forEach(w => w.classList.remove('sung')); });
      lyrScroll(lineEls[k]);
    }
    { const html = k >= 0 ? grp.map(j => `<div class="ovl${lineData[j].v ? ' v' + lineData[j].v : ''}">${lineEls[j].innerHTML}</div>`).join('') : '';
      const sameLine = grp.length > 1 && $('#ovCur').querySelectorAll('.ovl').length && gkey.startsWith(String(grp[0]) + ',');
      if (sameLine) $('#ovCur').innerHTML = html; else ovSwap(html); }
    $('#lyricOverlay').dataset.v = (k >= 0 && lineData[k].v) || '';
    { const nx = lineData.slice(k + 1).find(l => !l.ov); $('#ovNext').textContent = nx ? nx.l : ''; }
  }
  const ovl = $('#ovCur').querySelectorAll('.ovl');
  grp.forEach((kk, gi) => {
    const L = lineData[kk];
    const ws = lineEls[kk].querySelectorAll('.w'), ow = ovl[gi] ? ovl[gi].querySelectorAll('.w') : [];
    let sungN;
    if (L.w) sungN = L.w.filter(x => x <= t).length;
    else { const e = L.e ?? (lineData[k + 1]?.t ?? L.t + 4); const span = Math.min(e - L.t, L.n * .55 + .6); sungN = Math.ceil(((t - L.t) / span) * L.n); }
    // karaoke fill: each word sweeps from left to right over the time it is sung (long notes fill slowly)
    const prog = i => {
      if (L.w && L.we) { const a = L.w[i], b = L.we[i]; return t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a); }
      return i < sungN ? 1 : 0;
    };
    const paint = (w, i) => { const p = prog(i); w.style.setProperty('--p', (p * 100).toFixed(1) + '%'); w.classList.toggle('sung', p > 0); };
    ws.forEach(paint);
  });
}

document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); document.querySelector(`.tab[data-tab="${a.dataset.go}"]`).click(); window.scrollTo({ top: 0 }); });

/* ---------- tracklist ---------- */
function songType(s) {
  if (s.general) return 'General';
  if (!s.lines || !s.lines.length) return 'Instrumentals';
  if (/theme|finale/i.test(s.singer)) return 'Themes';
  return 'Characters';
}
const STYLES = [
  ['Rock', /rock|punk|metal/],
  ['Pop', /pop(?!-rock)|idol/],
  ['Ballads & quiet', /ballad|lullaby|nocturne|slow jam|quiet|lo-fi|acoustic/],
  ['Electronic', /electro|edm|synth|hyperpop|dance|drum and bass|future bass|chiptune|club/],
  ['Epic & cinematic', /epic|cinematic|battle|anthem|symphonic|finale|war-drum|taiko/],
  ['Dark & gothic', /dark|gothic|haunting|noir|villain|cabaret/],
  ['Jazz, blues & soul', /jazz|blues|soul|swing|bossa|r&b|big-band|cabaret/],
  ['Classical & orchestral', /orchestral|classical|waltz|choir|choral|hymn|piano|cello|violin|baroque|nocturne/],
  ['Latin & world', /latin|tango|flamenco|bossa|afrobeats|taiko|ska/],
  ['K-pop & hip-hop', /\bk-pop|hip-hop/],
  ['Folk & country', /folk|country|acoustic/],
];
function songStyles(s) { const g = (s.genre || '').toLowerCase(); return STYLES.filter(([, r]) => r.test(g)).map(([n]) => n); }
function startDrag(e) {
  e.preventDefault(); e.stopPropagation();
  const card = e.target.closest('.track'), grid = $('#tracks');
  card.classList.add('dragging'); document.body.classList.add('is-dragging');
  let scrollT = null;
  const move = ev => {
    const pt = ev.touches ? ev.touches[0] : ev;
    const over = document.elementFromPoint(pt.clientX, pt.clientY)?.closest('#tracks .track');
    if (over && over !== card) {
      const items = [...grid.children], a = items.indexOf(card), b = items.indexOf(over);
      grid.insertBefore(card, a < b ? over.nextSibling : over);
    }
    clearInterval(scrollT);
    if (pt.clientY < 80) scrollT = setInterval(() => scrollBy(0, -12), 16);
    else if (pt.clientY > innerHeight - 80) scrollT = setInterval(() => scrollBy(0, 12), 16);
  };
  const up = () => {
    clearInterval(scrollT);
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    card.classList.remove('dragging'); document.body.classList.remove('is-dragging');
    FAVS = new Set([...grid.querySelectorAll('.track')].map(t => t.dataset.id)); saveFavs(); buildTracks();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
const norm = t => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
let HITS = {};
function searchHit(s, q) {
  if (!q) return { ok: true };
  if (norm(s.title + ' ' + s.singer + ' ' + s.genre).includes(q)) return { ok: true };
  const L = (s.lines || []).find(l => l.l && norm(l.l).includes(q));
  if (L) return { ok: true, lyric: L.l };
  const all = norm((s.lines || []).filter(l => l.l).map(l => l.l).join(' '));
  return all.includes(q) ? { ok: true, lyric: '' } : { ok: false };
}
function buildAhSongs() {
  const box = document.getElementById('ahSongs'); if (!box) return;
  const L = SONGS.map((s, i) => ({ s, i })).filter(x => x.s.after);
  box.previousElementSibling.hidden = box.hidden = !L.length;
  box.innerHTML = L.map((x, k) => `<div class="track" data-i="${x.i}"><img class="fade" src="../img/th/${x.s.art}.jpg" onerror="this.onerror=null;this.src='../img/${x.s.art}.jpg'" onload="this.classList.add('ok')" alt="" loading="lazy"><span class="num">${String(k + 1).padStart(2, '0')}</span><div class="meta"><div class="tt">${esc(x.s.title)}</div><div class="ts">${esc(x.s.singer)} · ${esc(x.s.genre)}</div></div><span class="sparetag">18+</span></div>`).join('');
  box.querySelectorAll('.track').forEach(t => t.onclick = () => { document.querySelector('.tab[data-tab="music"]').click(); load(+t.dataset.i, true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
}
function buildTracks() {
  const card = (s, i, n) => `
    <div class="track${s.spare ? ' spare' : ''}" data-i="${i}" data-id="${s.id}">${dragOn ? '<span class="drag" title="Drag to change the order">⠿</span>' : ''}
      <img class="fade" src="../img/th/${s.art}.jpg" onerror="this.onerror=null;this.src='../img/${s.art}.jpg'" onload="this.classList.add('ok')" alt="" loading="lazy">
      <span class="num">${String(n).padStart(2, '0')}</span>
      ${s.video ? '<span class="badge">ANIMATED</span>' : ''}
      <div class="meta"><div class="tt">${esc(s.title)}</div><div class="ts">${esc(s.singer)} · ${esc(s.genre)}</div>${HITS[s.id] ? `<div class="lyhit">“${esc(HITS[s.id])}”</div>` : ''}</div>
      ${s.spare ? '<span class="sparetag">SPARE</span>' : ''}<button class="fav${FAVS.has(s.id) ? ' on' : ''}" data-id="${s.id}" title="${FAVS.has(s.id) ? 'Remove from My playlist' : 'Add to My playlist'}">${FAVS.has(s.id) ? '★' : '☆'}</button>
    </div>`;
  const f = FILT, sp = f.spares, mine = f.type === 'My playlist';
  const dragOn = mine && f.sort === 'order' && f.style === 'All';
  const favList = [...FAVS];
  const all = SONGS.map((s, i) => ({ s, i })).filter(x => !x.s.after);
  const main = all.filter(x => !x.s.spare), spares = all.filter(x => x.s.spare);
  main.forEach((x, k) => x.n = k + 1); spares.forEach((x, k) => x.n = k + 1);
  const begin = f.type === 'Begin here' && !norm(f.q);
  const pool = mine ? favList.map(id => all.find(x => x.s.id === id)).filter(x => x && (sp || !x.s.spare)) : begin ? STARTER.map(id => all.find(x => x.s.id === id)).filter(Boolean) : sp ? main.concat(spares) : main;
  const types = ['All', 'Themes', 'Characters', 'Instrumentals', 'General'].filter(t => t === 'All' || (sp ? main.concat(spares) : main).some(x => songType(x.s) === t));
  if (!types.includes(f.type) && f.type !== 'My playlist' && f.type !== 'Begin here') f.type = 'All';
  types.unshift('Begin here'); types.push('My playlist');
  const styles = ['All', ...STYLES.map(([n]) => n)].filter(t => t === 'All' || pool.some(x => songStyles(x.s).includes(t)));
  if (!styles.includes(f.style)) f.style = 'All';
  const chips = (arr, key) => arr.map(t => `<button data-k="${key}" data-v="${t}" class="${f[key] === t ? 'on' : ''}">${t === 'All' ? (key === 'type' ? 'All songs' : 'Any style') : t}</button>`).join('');
  const q = norm(f.q); HITS = {};
  const shown = pool.filter(x => { const h = searchHit(x.s, q); if (h.lyric) HITS[x.s.id] = h.lyric; return h.ok; }).filter(x => (mine || f.type === 'Begin here' || f.type === 'All' || songType(x.s) === f.type) && (f.style === 'All' || songStyles(x.s).includes(f.style)));
  if (f.sort === 'az') shown.sort((a, b) => a.s.title.localeCompare(b.s.title));
  else if (f.sort === 'singer') shown.sort((a, b) => a.s.singer.localeCompare(b.s.singer) || a.n - b.n);
  else if (f.sort === 'voice' || f.sort === 'voicem') { const o = f.sort === 'voice' ? { f: 0, m: 1, mix: 2, none: 3 } : { m: 0, f: 1, mix: 2, none: 3 }; shown.sort((a, b) => (o[a.s.voice] ?? 3) - (o[b.s.voice] ?? 3) || a.n - b.n); }
  const box = $('.song-filters');
  box.innerHTML = `
    <div class="row filters"><span class="lbl">Type</span>${chips(types, 'type')}${spares.length ? `<label class="sparesw" title="Spares are other versions and cut tracks"><input type="checkbox" id="spareToggle"${sp ? ' checked' : ''}> Show spares (${spares.length})</label>` : ''}</div>
    <div class="row filters"><span class="lbl">Style</span>${chips(styles, 'style')}</div>
    <div class="row filters"><span class="lbl">Sort</span>
      <select aria-label="Sort"><option value="order">${mine ? 'My order' : 'Story order'}</option><option value="az">A to Z</option><option value="singer">By singer</option><option value="voice">Female singers first</option><option value="voicem">Male singers first</option></select>
      <span class="viewsw"><button data-k="view" data-v="list" class="${f.view === 'list' ? 'on' : ''}" title="List view">☰ List</button><button data-k="view" data-v="grid" class="${f.view === 'grid' ? 'on' : ''}" title="Grid view">▦ Grid</button></span>
      <span class="count">${shown.length} of ${pool.length} songs${sp ? ` (incl. ${shown.filter(x => x.s.spare).length} spares)` : ''}</span></div>
    ${begin ? `<div class="drag-hint begin-hint">New here? These ${pool.length} are a good place to start, a mix of the big anthems and the quiet ones. Tap <b>All songs</b> for the full soundtrack (${main.length}).</div>` : ''}
    ${mine && pool.length > 1 ? `<div class="drag-hint">${dragOn ? 'Drag the ⠿ handle on a song to change what plays next.' : 'Set the sort to "My order" and style to "Any style" to drag songs around.'}</div>` : ''}`;
  const sel = box.querySelector('select'); sel.value = f.sort;
  sel.onchange = () => { f.sort = sel.value; buildTracks(); };
  const tg = box.querySelector('#spareToggle'); if (tg) tg.onchange = () => { f.spares = tg.checked; localStorage.setItem('encSpares', tg.checked ? '1' : '0'); buildTracks(); };
  box.querySelectorAll('button').forEach(b => b.onclick = () => { f[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'type') f.style = 'All'; if (b.dataset.k === 'view') localStorage.setItem('encView', f.view); buildTracks(); });
  $('#tracks').classList.toggle('list', f.view === 'list');
  $('#sparesNote').hidden = !sp;
  VIEW = shown.map(x => x.i);
  $('#tracks').innerHTML = shown.length ? shown.map((x, k) => card(x.s, x.i, mine || begin ? k + 1 : (x.s.spare ? 'S' + String(x.n).padStart(2, '0') : x.n))).join('') : `<div class="empty">${mine && !pool.length ? 'Your playlist is empty. Tap the ☆ on any song to add it here.' : (f.q ? 'No songs match "' + esc(f.q) + '". Try fewer words, or turn on Show spares.' : 'No songs match these filters.')}</div>`;
  if (dragOn) document.querySelectorAll('#tracks .track .drag').forEach(h => h.addEventListener('pointerdown', startDrag));
  document.querySelectorAll('#tracks .track .fav').forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.id; FAVS.has(id) ? FAVS.delete(id) : FAVS.add(id); saveFavs(); buildTracks(); syncFavBtn(); });
  document.querySelectorAll('#tracks .track').forEach(t => t.onclick = () => { load(+t.dataset.i, true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.querySelectorAll('#tracks .track, #ahSongs .track').forEach(t => t.classList.toggle('playing', +t.dataset.i === cur));
}

/* ---------- cast / endings ---------- */
/* chorus previews on cast cards (shared player /js/nq-hook.js); falls back to nothing if it didn't load */
const NQ = window.NQHook || { add() {}, pill() { return ''; }, label() { return ''; }, setup() {} };
NQ.setup({ ns: 'agmirage-encorev2', accent: '#ffd89a', full: id => { const i = SONGS.findIndex(x => x.id === id); if (i < 0) return; lb.classList.remove('open'); document.querySelector('.tab[data-tab="music"]').click(); load(i, true); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
{ const st = document.createElement('style'); st.textContent = '.card-grid .cc{display:flex;flex-direction:column;align-items:flex-start}.card-grid .cc .nqh-pill{margin:8px 0 0 6px}#lbSong{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:5}#lbSong .nqh-pill{margin:0;font-size:14px;padding:9px 16px}'; document.head.appendChild(st); }
const lb = $('#lightbox');
let lbList = [], lbI = 0;
function openLB(src, list) { lbList = list || [src]; lbI = Math.max(0, lbList.indexOf(src)); showLB(); lb.classList.add('open'); }
document.querySelectorAll('.map img').forEach((im, _, all) => im.onclick = () => openLB(im.src, [...all].map(x => x.src)));
const LBS = {};
function showLB() { { let w = $('#lbSong'); if (!w) { w = document.createElement('div'); w.id = 'lbSong'; lb.appendChild(w); } const id = LBS[lbList[lbI]]; w.innerHTML = id ? NQ.pill(id, NQ.label(id) + ' · chorus preview') : ''; } lb.querySelector('img').src = lbList[lbI]; lb.classList.toggle('multi', lbList.length > 1); $('#lbCount').textContent = lbList.length > 1 ? `${lbI + 1} / ${lbList.length}` : ''; }
function stepLB(d) { if (lbList.length < 2) return; lbI = (lbI + d + lbList.length) % lbList.length; showLB(); }
$('#lbPrev').onclick = e => { e.stopPropagation(); stepLB(-1); };
$('#lbNext').onclick = e => { e.stopPropagation(); stepLB(1); };
lb.onclick = e => { if (e.target === lb || e.target.classList.contains('lb-close')) lb.classList.remove('open'); };
addEventListener('keydown', e => {
  if (!lb.classList.contains('open')) return;
  if (e.key === 'Escape') lb.classList.remove('open');
  else if (e.key === 'ArrowRight') { e.preventDefault(); stepLB(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLB(-1); }
});
let tx = null;
lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) stepLB(dx < 0 ? 1 : -1); tx = null; });

function buildCast(cast) {
  const groups = ['All', ...new Set(cast.map(c => c.group))];
  const f = $('#castFilters');
  f.innerHTML = groups.map((g, i) => `<button class="${i ? '' : 'on'}" data-g="${g}">${g}</button>`).join('');
  const grid = $('#castGrid'), inp = $('#castSearch'), clr = $('#castClear'), sel = $('#castSort'), none = $('#castNone');
  const nrm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  cast.forEach((c, i) => {
    c._i = i;
    const first = nrm(c.name).split(' ')[0];
    const songs = SONGS.filter(s => nrm(s.singer).includes(nrm(c.name)) || nrm(s.singer).split(/[ &,]+/).includes(first)).map(s => s.title);
    { const fn = nrm(c.name), mine = SONGS.filter(s => !s.spare && !s.general && !/[&,]/.test(s.singer) && (nrm(s.singer) === fn || nrm(s.singer).endsWith(' ' + fn) || nrm(s.singer).split(' ')[0] === first || nrm(s.singer).split(' ').includes(first) && nrm(s.singer).includes(fn.split(' ').slice(-1)[0]))); c._song = mine.length ? mine[0].id : ''; if (c._song) LBS[new URL(`../cards/${c.file}.jpg?v=2`, location.href).href] = c._song; }
    c._txt = nrm([c.name, c.group, c.faction, c.subtitle, c.signature, c.spirit, (c.tags || []).join(' '), c.blurb, songs.join(' ')].join(' '));
  });
  const st = { g: 'All', q: '', sort: 'default' };
  const FO = ['Conservatory', 'Underground', 'Choir', 'Independent', 'Scholarship', 'Kotone Hall', 'Brennic Union', 'Faculty', 'Outsiders'];
  const age = c => (typeof c.age === 'number' ? c.age : null);
  const render = () => {
    const q = nrm(st.q).trim(), words = q.split(/\s+/).filter(Boolean);
    let list = cast.filter(c => (st.g === 'All' || c.group === st.g) && words.every(w => c._txt.includes(w)));
    const byName = (a, b) => a.name.localeCompare(b.name);
    if (st.sort === 'az') list.sort(byName);
    else if (st.sort === 'za') list.sort((a, b) => byName(b, a));
    else if (st.sort === 'young' || st.sort === 'old') list.sort((a, b) => { const x = age(a), y = age(b); if (x == null && y == null) return byName(a, b); if (x == null) return 1; if (y == null) return -1; return (st.sort === 'young' ? x - y : y - x) || byName(a, b); });
    else if (st.sort === 'group') list.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || byName(a, b));
    else if (st.sort === 'faction') list.sort((a, b) => FO.indexOf(a.faction) - FO.indexOf(b.faction) || groups.indexOf(a.group) - groups.indexOf(b.group) || byName(a, b));
    else list.sort((a, b) => a._i - b._i);
    let last = null;
    grid.innerHTML = list.map(c => { let h = ''; if (st.sort === 'faction' && c.faction !== last) { last = c.faction; h = `<h3 class="cast-h">${esc(c.faction || 'Other')}</h3>`; } return h + `<div class="cc"><img class="fade" src="../cards/th/${c.file}.jpg?v=2" data-full="../cards/${c.file}.jpg?v=2" onload="this.classList.add('ok')" alt="${c.name}" loading="lazy">${c._song ? NQ.pill(c._song) : ''}</div>`; }).join('');
    none.hidden = list.length > 0;
    const imgs = [...grid.querySelectorAll('img')]; imgs.forEach(im => im.onclick = () => openLB(new URL(im.dataset.full, location.href).href, imgs.map(x => new URL(x.dataset.full, location.href).href)));
  };
  f.querySelectorAll('button').forEach(b => b.onclick = () => { f.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); st.g = b.dataset.g; render(); });
  let tm; inp.oninput = () => { clr.hidden = !inp.value; clearTimeout(tm); tm = setTimeout(() => { st.q = inp.value; render(); }, 120); };
  clr.onclick = () => { inp.value = ''; clr.hidden = true; st.q = ''; render(); inp.focus(); };
  sel.onchange = () => { st.sort = sel.value; render(); };
  render();
}
function buildEndings(list) {
  const g = $('#endGrid');
  g.innerHTML = list.map(e => { const m = e.file.match(/ending-(s?\d+)/i), k = m ? m[1].toUpperCase() : ''; const lab = k.startsWith('S') ? `Spirit ending ${k}` : `Ending ${k}`;
    return `<div class="end locked"><div class="lock">🔒</div><small>${lab}</small><span>${esc(e.name)}</span></div>`; }).join('');
}

Promise.all([fetch('../data/site.json?v=' + Date.now()).then(r => r.json()), fetch('../data/spares.json?v=' + Date.now()).then(r => r.json()).catch(() => ({ songs: [] }))]).then(([d, sp]) => {
  { const m = d.songs.filter(s => !s.spare && !s.after); SONGS = m.filter(s => s.v2).concat(m.filter(s => !s.v2), sp.songs.filter(s => !s.after).map(s => Object.assign(s, { spare: true }))); } /* new V2 songs first */ buildTracks(); buildAhSongs(); NQ.add(SONGS.filter(s => !s.spare).map(s => ({ id: s.id, title: s.title, who: s.singer, src: '../audio/' + s.id + '.mp3', lines: s.lines, secret: s.secret, voice: s.voice, art: '../img/th/' + s.art + '.jpg' }))); buildCast(d.cast); /* V2: endings not written yet */ 0;
  const q = new URLSearchParams(location.search), qi = SONGS.findIndex(s => s.id === q.get('song'));
  const fsp = SONGS.findIndex(x => x.spare);
  load(qi >= 0 ? qi : 0, false);
  if (q.get('t')) { audio.addEventListener('loadedmetadata', () => { audio.currentTime = +q.get('t'); if (q.has('play')) play(); }, { once: true }); }
});
/* keep an open tab's lyrics fresh: re-read the song data when the tab comes back after a while */
let lastData = Date.now();
function refreshData() {
  if (Date.now() - lastData < 60000) return; lastData = Date.now();
  Promise.all([fetch('../data/site.json?v=' + Date.now()).then(r => r.json()), fetch('../data/spares.json?v=' + Date.now()).then(r => r.json())]).then(([d, sp]) => {
    const by = {}; d.songs.concat(sp.songs).forEach(x => by[x.id] = x);
    const s0 = SONGS[cur], before = s0 && JSON.stringify(s0.lines);
    SONGS.forEach(x => { const n = by[x.id]; if (n) { x.lines = n.lines; x.synced = n.synced; } });
    if (s0 && JSON.stringify(s0.lines) !== before) buildLyrics(s0);
  }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshData(); });
window.addEventListener('focus', refreshData);
audio.addEventListener('play', refreshData);
  /* ---------- search ---------- */
  const inp = document.getElementById('songSearch'), clr = document.getElementById('searchClear');
  if (!inp) return;
  let tm;
  inp.addEventListener('input', () => { clr.hidden = !inp.value; clearTimeout(tm); tm = setTimeout(() => { FILT.q = inp.value; buildTracks(); }, 120); });
  clr.onclick = () => { inp.value = ''; clr.hidden = true; FILT.q = ''; buildTracks(); inp.focus(); };
})();

/* ---------- after hours ---------- */
document.querySelectorAll('.ah').forEach(c => c.addEventListener('click', () => {
  if (c.classList.contains('shown')) return;
  c.classList.add('shown');
  const v = c.querySelector('video'); const a = document.querySelector('audio');
  if (a && !a.paused) a.pause();
  document.querySelectorAll('.ah video').forEach(o => { if (o !== v) o.pause(); });
  if (v) v.play().catch(() => {});
}));
(function () {
  const gate = document.getElementById('ahGate'), body = document.getElementById('ahBody');
  if (!gate || !body) return;
  const open = () => { gate.hidden = true; body.hidden = false; };
  if (localStorage.getItem('encAH18') === '1') open();
  document.getElementById('ahYes').onclick = () => { localStorage.setItem('encAH18', '1'); open(); };
  document.getElementById('ahNo').onclick = () => { const b = document.querySelector('.tab[data-tab="music"]') || document.querySelector('.tab'); if (b) b.click(); };
})();

