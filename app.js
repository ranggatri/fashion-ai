const $ = s => document.querySelector(s);
const TITLE = 'Fashion AI Generator';
let photo = null, url = null, sel = clean(load('sel'));

function load(k) { try { return JSON.parse(localStorage.getItem('fag.' + k)); } catch { return null; } }
function store(k, v) { try { localStorage.setItem('fag.' + k, JSON.stringify(v)); } catch {} }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
function status(t) { $('#status').textContent = t; $('#status').hidden = !t; }

// ---------- IndexedDB ----------
let dbp;
function db() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('fag', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('hist', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function idb(name, mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(name, mode), r = fn(t.objectStore(name));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}

// ---------- Navigasi ----------
function go(p) {
  document.querySelectorAll('.page').forEach(e => e.classList.toggle('on', e.id === 'p-' + p));
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.go === p));
  scrollTo(0, 0);
  if (p === 'riwayat') renderHistory();
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));

// ---------- Pilihan ----------
function summary(g) { return g.fields.map(f => f.opts[sel[f.id]][0]).join(', '); }
function renderGroups() {
  const box = $('#groups'); box.textContent = '';
  for (const g of GROUPS) {
    const d = document.createElement('details'), s = document.createElement('summary'), sm = document.createElement('small');
    s.textContent = g.title; sm.textContent = summary(g); sm.style.display = 'block';
    s.append(sm); d.append(s);
    for (const f of g.fields) {
      const l = document.createElement('label'), x = document.createElement('select');
      l.className = 'f'; l.textContent = f.label; x.id = 'f-' + f.id;
      f.opts.forEach((o, i) => x.add(new Option(o[0], i)));
      x.value = sel[f.id];
      x.onchange = () => { sel[f.id] = +x.value; sm.textContent = summary(g); update(); };
      l.append(x); d.append(l);
    }
    box.append(d);
  }
}
function update() {
  store('sel', sel);
  $('#prompt').value = buildPrompt(sel);
  const w = [];
  if (sel.frame === 3) w.push('Close-up hanya menampilkan detail, pose dan tubuh model hampir tidak terlihat.');
  if (sel.frame === 2 && [3,4,5].includes(sel.cloth)) w.push('Half body bisa memotong celana atau rok. Pilih Full body atau 3/4 body.');
  if (sel.gender === 1 && sel.hair === 4) w.push('Anda memilih model laki-laki dengan hijab. Ganti Rambut bila tidak disengaja.');
  $('#warn').textContent = w.join(' '); $('#warn').hidden = !w.length;
}

// ---------- Foto ----------
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
function setPhoto(f) {
  if (url) URL.revokeObjectURL(url);
  photo = f; url = f ? URL.createObjectURL(f) : null;
  $('#preview').hidden = !f; $('#drop').hidden = !!f;
  if (f) $('#img').src = url; else { $('#img').removeAttribute('src'); $('#file').value = ''; }
  status('');
}
$('#file').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  const type = f.type || { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext];
  if (!TYPES.includes(type)) { e.target.value = ''; return toast('Format harus JPG, PNG, atau WebP'); }
  // Isi foto dibaca penuh ke memori (file asli di galeri tidak disentuh);
  // nama dibuat sederhana karena sebagian HP menolak nama yang rumit saat berbagi
  let file;
  try { file = new File([await f.arrayBuffer()], 'produk.' + (type === 'image/jpeg' ? 'jpg' : type.split('/')[1]), { type }); }
  catch { e.target.value = ''; return toast('Foto tidak bisa dibaca. Pilih foto lain.'); }
  setPhoto(file);
  idb('kv', 'readwrite', s => s.put(file, 'photo')).catch(() => toast('Foto tidak bisa disimpan untuk nanti'));
};
$('#img').onerror = () => { if (photo) { removePhoto(); toast('Foto rusak atau tidak bisa dibaca'); } };
function removePhoto() { setPhoto(null); idb('kv', 'readwrite', s => s.delete('photo')).catch(() => {}); }
$('#hapus').onclick = removePhoto;
$('#ganti').onclick = () => { $('#file').value = ''; $('#file').click(); };

// ---------- Kirim ----------
function needPhoto() {
  if (photo) return false;
  toast('Pilih foto produk dulu'); $('#drop').scrollIntoView({ block: 'center' });
  return true;
}
function canShareFile() {
  try { return !!(photo && navigator.share && navigator.canShare && navigator.canShare({ files: [photo] })); }
  catch { return false; }
}
function copyNow(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
  return Promise.resolve().then(() => legacyCopy(text));
}
function legacyCopy(text) {
  const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove();
  if (!ok) throw new Error('copy');
}
async function copyPrompt() {
  try { await copyNow($('#prompt').value); toast('Prompt tersalin'); addHistory(); }
  catch { $('#prompt').closest('details').open = true; $('#prompt').select(); toast('Salin manual dari kotak prompt'); }
}
function showFallback(msg) {
  $('#fallback').hidden = false;
  $('#foto').hidden = !canShareFile();
  status(msg);
  $('#fallback').scrollIntoView({ block: 'start' });
}
let shareError = '';
async function share(data) {
  try { await navigator.share(data); return 'ok'; }
  catch (e) { shareError = e.name + ': ' + e.message; return e.name === 'AbortError' ? 'batal' : 'gagal'; }
}
$('#kirim').onclick = async () => {
  if (needPhoto()) return;
  update();
  const data = { title: TITLE, text: $('#prompt').value, files: [photo] };
  let ok = false;
  try { ok = canShareFile() && navigator.canShare(data); } catch {}
  addHistory();
  if (!ok) return showFallback('Browser ini tidak bisa membagikan foto dan teks sekaligus. Ikuti langkah di bawah.');
  // Cadangan: sebagian aplikasi penerima membuang teks dan hanya mengambil foto
  const copied = copyNow(data.text).then(() => true, () => false);
  const r = await share(data);
  const c = await copied;
  if (r === 'gagal') return showFallback('Menu berbagi gagal dibuka. Kirim secara manual.');
  if (r === 'batal') return status('Berbagi dibatalkan. Tekan tombol kirim untuk mencoba lagi. Jika menu tidak muncul sama sekali, pilih ulang foto. (' + shareError + ')');
  status('Menu berbagi selesai. Periksa di Gemini: foto harus terlampir dan teks terisi.' + (c ? ' Jika teks kosong, tempel saja (prompt sudah disalin).' : ' Jika teks kosong, tekan Salin Prompt lalu tempel.') + ' Jangan lupa tekan kirim di Gemini.');
};
$('#manual').onclick = () => { if (!needPhoto()) showFallback('Ikuti langkah berikut.'); };
$('#foto').onclick = async () => {
  if (needPhoto()) return;
  if (await share({ files: [photo] }) === 'ok') return toast('Menu berbagi selesai');
  status('Foto tidak terkirim. Lampirkan langsung dari galeri di Gemini. (' + shareError + ')');
  $('#status').scrollIntoView({ block: 'center' });
};
$('#salin').onclick = $('#salin2').onclick = copyPrompt;
// Tautan tetap membuka Gemini; prompt disalin pada ketukan yang sama
$('#langsung').onclick = () => { update(); copyPrompt(); };

// ---------- Riwayat & favorit ----------
async function addHistory() {
  try {
    const all = await idb('hist', 'readonly', s => s.getAll());
    const prompt = buildPrompt(sel);
    const same = all.find(h => h.prompt === prompt);
    const item = { id: same ? same.id : Date.now(), at: Date.now(), sel: { ...sel }, prompt };
    await idb('hist', 'readwrite', s => s.put(item));
    const old = all.filter(h => h.id !== item.id).sort((a, b) => b.at - a.at).slice(19);
    for (const h of old) await idb('hist', 'readwrite', s => s.delete(h.id));
  } catch { toast('Riwayat tidak bisa disimpan'); }
}
const label = s => GROUPS.map(g => g.fields.map(f => f.opts[s[f.id]][0]).join(', ')).join(' · ');
function card(title, s, onDelete) {
  s = clean(s);
  const c = document.createElement('div'); c.className = 'card';
  const b = document.createElement('b'); b.textContent = title;
  const p = document.createElement('p'); p.className = 'muted'; p.textContent = label(s);
  const det = document.createElement('details'), sum = document.createElement('summary'), pre = document.createElement('p');
  sum.textContent = 'Lihat prompt'; pre.textContent = buildPrompt(s); pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '12px'; det.append(sum, pre);
  const row = document.createElement('div'); row.className = 'row';
  const use = document.createElement('button'); use.className = 'btn primary'; use.textContent = 'Gunakan kembali';
  use.onclick = () => { sel = { ...s }; renderGroups(); update(); go('buat'); toast('Konfigurasi dipakai'); };
  const del = document.createElement('button'); del.className = 'btn danger'; del.textContent = 'Hapus'; del.onclick = onDelete;
  row.append(use, del); c.append(b, p, det, row);
  return c;
}
function empty(box, t) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = t; box.append(p); }
async function renderHistory() {
  const favs = load('fav') || [], fbox = $('#favs');
  fbox.textContent = '';
  if (!favs.length) empty(fbox, 'Belum ada favorit.');
  favs.forEach((f, i) => fbox.append(card('★ ' + f.name, f.sel, () => { favs.splice(i, 1); store('fav', favs); renderHistory(); })));
  let all = [];
  try { all = await idb('hist', 'readonly', s => s.getAll()); } catch {}
  const hbox = $('#hist'); hbox.textContent = '';
  if (!all.length) empty(hbox, 'Belum ada riwayat. Riwayat muncul setelah Anda mengirim atau menyalin prompt.');
  all.sort((a, b) => b.at - a.at).forEach(h => hbox.append(card(new Date(h.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }), h.sel, async () => { await idb('hist', 'readwrite', s => s.delete(h.id)); renderHistory(); })));
}
$('#favorit').onclick = () => {
  const favs = load('fav') || [];
  if (favs.some(f => JSON.stringify(clean(f.sel)) === JSON.stringify(sel))) return toast('Sudah ada di favorit');
  const name = ['cloth', 'bg', 'style'].map(id => FIELDS.find(f => f.id === id).opts[sel[id]][0]).join(' · ');
  favs.unshift({ name, sel: { ...sel } });
  store('fav', favs.slice(0, 30));
  toast(load('fav') ? 'Tersimpan di Riwayat › Favorit' : 'Favorit tidak bisa disimpan');
};

// ---------- Pengaturan ----------
$('#reset').onclick = () => { sel = { ...DEFAULTS }; renderGroups(); update(); toast('Pilihan dikembalikan'); };
$('#clearHist').onclick = async () => {
  if (!confirm('Hapus semua riwayat?')) return;
  try { await idb('hist', 'readwrite', s => s.clear()); toast('Riwayat dihapus'); } catch { toast('Gagal menghapus'); }
};
$('#clearAll').onclick = async () => {
  if (!confirm('Hapus riwayat, favorit, pengaturan, dan foto tersimpan?')) return;
  try {
    await idb('hist', 'readwrite', s => s.clear());
    await idb('kv', 'readwrite', s => s.clear());
    Object.keys(localStorage).filter(k => k.startsWith('fag.')).forEach(k => localStorage.removeItem(k));
    sel = { ...DEFAULTS }; setPhoto(null); renderGroups(); $('#prompt').value = buildPrompt(sel); $('#fallback').hidden = true;
    toast('Semua data lokal dihapus');
  } catch { toast('Gagal menghapus'); }
};

// ---------- PWA ----------
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('#pasang').hidden = false; });
$('#pasang').onclick = async () => { installEvent.prompt(); await installEvent.userChoice; $('#pasang').hidden = true; };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

renderGroups(); update(); go('beranda');
idb('kv', 'readonly', s => s.get('photo')).then(f => { if (f && !photo) setPhoto(f); }).catch(() => {});
