/* ============================================================
   SERVER AI SCAN LJK (Google Apps Script) - satu berkas
   - t:'esai'      : baca tulisan tangan esai + beri skor
   - t:'kuncifile' : baca kunci jawaban dari foto/PDF/teks
   Properti skrip (Setelan proyek > Properti skrip):
     KUNCI       = kata sandi (sama dengan di aplikasi > Pengaturan)
     AI_KEY      = kunci API Gemini / Claude
     AI_PROVIDER = gemini | claude   (opsional, otomatis dari awalan kunci)
     AI_MODEL    = nama model yang mendukung gambar (opsional)
     ESAI_MAKS   = batas lembar esai per hari (opsional, bawaan 300)
   ============================================================ */

function jsonKeluar_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function aiTugas_(q) {
  var t = String(q.t || '');
  if (t === 'esai') return esaiKoreksi_(q.d || {});
  if (t === 'kuncifile') return kunciBaca_(q.d || {});
  return { ok: false, e: 'jenis' };
}

function doPost(e) {
  var q = {};
  try { q = JSON.parse(e.postData.contents); } catch (x) { return jsonKeluar_({ ok: false, err: 'format' }); }
  var kunci = String(PropertiesService.getScriptProperties().getProperty('KUNCI') || '');
  if (!kunci || String(q.k || '') !== kunci) return jsonKeluar_({ ok: false, err: 'izin' });
  if (q.a !== 'ai') return jsonKeluar_({ ok: false, err: 'aksi' });
  try { return jsonKeluar_(aiTugas_(q)); }
  catch (er) { return jsonKeluar_({ ok: false, err: 'ai-' + String(er && er.message || er).slice(0, 120) }); }
}

function doGet() { return jsonKeluar_({ ok: true, info: 'Server AI Scan LJK aktif' }); }

/* Jalankan sekali dari editor untuk memberi izin UrlFetchApp. */
function esaiUji_() { UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true }); Logger.log('Izin OK'); }

/* ---------- ESAI ---------- */
function esaiPercobaan_(teks) {
  var s = String(teks || '').replace(/^\s*```\w*/, '').replace(/```\s*$/, ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

function esaiKoreksi_(d) {
  var p = PropertiesService.getScriptProperties(), kunci = String(p.getProperty('AI_KEY') || '');
  if (!kunci) return { ok: false, e: 'ai-belum-diatur' };
  var img = String(d.img || ''); if (img.length < 1000) return { ok: false, e: 'ai-gambar kosong' };
  var hari = Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyyMMdd'), nk = 'ESAI_N_' + hari, n = +(p.getProperty(nk) || 0), maks = +(p.getProperty('ESAI_MAKS') || 300);
  if (n >= maks) return { ok: false, e: 'ai-batas' };
  var soal = (d.esai || []).slice(0, 12).map(function (e) { return 'Esai ' + e.no + ' (skor maksimal ' + e.maks + '): ' + (String(e.kunci || '').trim() ? 'KUNCI/RUBRIK: ' + String(e.kunci).slice(0, 1500) : 'tidak ada kunci; nilai berdasarkan ketepatan dan kelengkapan jawaban menurut mata pelajaran.'); }).join('\n');
  var ketat = { longgar: 'Nilai dengan murah hati: beri skor penuh bila inti jawaban benar walau kurang lengkap.', sedang: 'Nilai seimbang: skor sebanding dengan kelengkapan dan ketepatan jawaban terhadap kunci.', ketat: 'Nilai ketat: skor penuh hanya bila jawaban lengkap dan tepat; kurangi untuk bagian yang hilang atau keliru.' }[String(d.ketat || 'sedang')] || '';
  var sistem = 'Kamu asisten guru ' + String(d.mapel || 'mata pelajaran') + ' di SMA. Foto yang diberikan adalah bagian "JAWABAN ESAI" lembar jawaban siswa, ditulis tangan, bernomor 1, 2, 3, ... dan boleh terdiri dari dua kolom serta sub-bagian A, B, C. ' +
    'Tugasmu: (1) baca tulisan tangan tiap nomor dan salin menjadi teks yang RAPI dan mudah dibaca (perbaiki huruf yang jelas keliru baca, pertahankan isi dan angka asli siswa, tulis [tidak terbaca] bila benar-benar tidak bisa dibaca, jangan menambah jawaban yang tidak ditulis siswa); ' +
    '(2) beri skor tiap nomor dari 0 sampai skor maksimalnya dengan mengacu pada kunci/rubrik; skor boleh desimal kelipatan 0,5; (3) tulis ulasan singkat (maksimal 25 kata) alasan skor. ' + ketat + ' Abaikan cap tanggal atau nama kamera di foto. Nomor yang kosong diberi skor 0. ' +
    'Keluarkan HANYA JSON valid tanpa Markdown dengan bentuk {"esai":[{"no":1,"teks":"...","skor":0,"ulasan":"..."}]} berisi semua nomor esai yang diminta.';
  var tanya = 'Daftar esai yang dinilai:\n' + soal;
  var prov = String(p.getProperty('AI_PROVIDER') || '').toLowerCase(), gem = prov ? prov.indexOf('gem') >= 0 : kunci.indexOf('AIza') === 0, model = String(p.getProperty('AI_MODEL') || ''), res, teks = '';
  if (gem) {
    model = model && model.indexOf('gemini') === 0 ? model : 'gemini-2.5-flash';
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(kunci), { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ systemInstruction: { parts: [{ text: sistem }] }, contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: img } }, { text: tanya }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } }) });
    if (res.getResponseCode() >= 300) return { ok: false, e: 'ai-' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 120) };
    var j = JSON.parse(res.getContentText()); teks = (((j.candidates || [])[0] || {}).content || {}).parts; teks = teks && teks[0] ? teks[0].text : '';
  } else {
    model = model && model.indexOf('claude') === 0 ? model : 'claude-sonnet-5-5';
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': kunci, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: model, max_tokens: 3000, system: sistem, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } }, { type: 'text', text: tanya }] }] }) });
    if (res.getResponseCode() >= 300) return { ok: false, e: 'ai-' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 120) };
    var j2 = JSON.parse(res.getContentText()); teks = j2.content && j2.content[0] ? j2.content[0].text : '';
  }
  var o = esaiPercobaan_(teks); if (!o || !o.esai) return { ok: false, e: 'ai-format' };
  p.setProperty(nk, String(n + 1));
  var hasil = (d.esai || []).map(function (e) { var a = null; o.esai.forEach(function (z) { if (+z.no === +e.no) a = z; }); a = a || {}; var sk = Math.max(0, Math.min(+a.skor || 0, +e.maks || 10)); return { no: e.no, teks: String(a.teks || '').slice(0, 2000), skor: sk, ulasan: String(a.ulasan || '').slice(0, 300) }; });
  return { ok: true, r: { esai: hasil } };
}


/* ---------- KUNCI JAWABAN ---------- */
function kunciJson_(teks) {
  var s = String(teks || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

function kunciBaca_(d) {
  var p = PropertiesService.getScriptProperties();
  var kunci = String(p.getProperty('AI_KEY') || '');
  if (!kunci) return { ok: false, e: 'ai-belum-diatur' };
  var n = Math.max(1, Math.min(+d.n || 30, 100));
  var opsi = Math.max(2, Math.min(+d.opsi || 5, 5));
  var huruf = 'ABCDE'.slice(0, opsi);
  var sistem = 'Kamu asisten guru. Dari berkas yang diberikan, ambil KUNCI JAWABAN ' +
    'pilihan ganda (' + n + ' soal, pilihan ' + huruf + ') dan, bila ada, ' +
    'KUNCI/RUBRIK ESAI per nomor. Berkas bisa berupa daftar kunci, soal ' +
    'lengkap dengan kunci, atau lembar jawaban yang sudah diisi guru. ' +
    'Jangan menebak: nomor yang tidak ada diisi "?". Keluarkan HANYA JSON ' +
    'Untuk pg tulis satu huruf per nomor; bila satu nomor punya lebih dari satu jawaban benar, tulis dalam kurung siku, contoh [ABE]. ' +
    '{"pg":"...","esai":[{"no":1,"kunci":"..."}]}. pg harus berisi tepat ' + n + ' nomor.';
  var teks = String(d.teks || '').slice(0, 12000);
  var imgs = (d.imgs || []).slice(0, 3);
  var pdf = String(d.pdf || '');
  if (!teks && !imgs.length && pdf.length < 100) return { ok: false, e: 'ai-berkas kosong' };
  var prov = String(p.getProperty('AI_PROVIDER') || '').toLowerCase();
  var gem = prov ? prov.indexOf('gem') >= 0 : kunci.indexOf('AIza') === 0;
  var model = String(p.getProperty('AI_MODEL') || '');
  var res, out = '';
  if (gem) {
    if (model.indexOf('gemini') !== 0) model = 'gemini-2.5-flash';
    var parts = [];
    if (pdf) parts.push({ inline_data: { mime_type: 'application/pdf', data: pdf } });
    imgs.forEach(function (g) { parts.push({ inline_data: { mime_type: 'image/jpeg', data: g } }); });
    parts.push({ text: teks ? 'Isi berkas:\n' + teks : 'Baca berkas terlampir.' });
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(kunci), {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ systemInstruction: { parts: [{ text: sistem }] }, contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }) });
    if (res.getResponseCode() >= 300) return { ok: false, e: 'ai-' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 120) };
    var j = JSON.parse(res.getContentText());
    var pt = (((j.candidates || [])[0] || {}).content || {}).parts;
    out = pt && pt[0] ? pt[0].text : '';
  } else {
    if (model.indexOf('claude') !== 0) model = 'claude-sonnet-5-5';
    var isi = [];
    if (pdf) isi.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf } });
    imgs.forEach(function (g) { isi.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: g } }); });
    isi.push({ type: 'text', text: teks ? 'Isi berkas:\n' + teks : 'Baca berkas terlampir.' });
    res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': kunci, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: model, max_tokens: 3000, system: sistem, messages: [{ role: 'user', content: isi }] }) });
    if (res.getResponseCode() >= 300) return { ok: false, e: 'ai-' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 120) };
    var j2 = JSON.parse(res.getContentText());
    out = j2.content && j2.content[0] ? j2.content[0].text : '';
  }
  var o = kunciJson_(out);
  if (!o) return { ok: false, e: 'ai-format' };
  var tk = [];
  String(o.pg || '').toUpperCase().replace(/\[([A-E]+)\]|([A-E?])/g, function (m, g, c) {
    tk.push(g ? (g.length > 1 ? '[' + g + ']' : g) : c); return '';
  });
  while (tk.length < n) tk.push('?');
  var pg = tk.slice(0, n).join('');
  var es = (o.esai || []).slice(0, 20).map(function (e) {
    return { no: +e.no || 0, kunci: String(e.kunci || '').slice(0, 1500) };
  });
  return { ok: true, r: { pg: pg, esai: es } };
}
