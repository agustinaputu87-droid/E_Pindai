# SCAN LJK: Pemindai Lembar Jawab (PG + Esai AI)

- `web/index.html` : aplikasi (dipasang di **GitHub Pages**)
- `apps-script/`   : server AI (**Google Apps Script**, dipasang lewat **Cloud Shell** + clasp)
- Data siswa/ujian tersimpan di peramban perangkat; kunci API AI hanya ada di server Apps Script.

## 1. Taruh di GitHub
```bash
git init && git add . && git commit -m "Scan LJK"
git branch -M main
git remote add origin https://github.com/USERNAME/scan-ljk.git
git push -u origin main
```
Di GitHub: **Settings > Pages > Source: GitHub Actions**. Setelah workflow
"Deploy aplikasi web" selesai, aplikasi ada di `https://USERNAME.github.io/scan-ljk/`.

## 2. Deploy server dari Cloud Shell
Buka https://shell.cloud.google.com lalu:
```bash
git clone https://github.com/USERNAME/scan-ljk.git && cd scan-ljk
```
Sekali saja, aktifkan **Apps Script API**: https://script.google.com/home/usersettings
```bash
bash scripts/deploy-cloudshell.sh
```
Skrip memasang clasp, login, membuat proyek, push, dan mencetak alamat `/exec`.
Update berikutnya: `git pull && bash scripts/deploy-cloudshell.sh` (alamat /exec tetap sama).

## 3. Langkah manual sekali (editor Apps Script, `clasp open-script`)
1. Setelan proyek > **Properti skrip**: `KUNCI` (sandi bebas), `AI_KEY` (kunci Gemini/Claude).
   Opsional: `AI_PROVIDER` (gemini/claude), `AI_MODEL`, `ESAI_MAKS` (bawaan 300/hari).
2. Jalankan fungsi `esaiUji_` sekali, setujui izin "Menyambung ke layanan eksternal".

## Android
- **Pasang aplikasi**: buka alamat GitHub Pages di Chrome Android, menu ⋮ > **Pasang aplikasi** / Tambahkan ke layar utama. Jalan layar penuh dan tetap bisa dibuka tanpa internet (AI butuh internet).
- **Cloud Shell di HP**: buka https://shell.cloud.google.com di Chrome, aktifkan "Situs desktop". Lebih mudah dari laptop/PC bila ada; deploy cukup dilakukan sekali.
- Kamera: tombol unggah foto di tab Scan menawarkan kamera atau galeri. Foto tegak, terang, seluruh lembar terlihat.
- Data tersimpan di Chrome HP ini: rutin pakai Pengaturan > Unduh cadangan data.

## 4. Pakai
Buka aplikasi > ⚙ Pengaturan: isi alamat `/exec` dan `KUNCI`, lalu daftar siswa
(`kelas;absen;nama`). Tab Ujian, Scan, Hasil seperti sebelumnya.

## Opsional: deploy otomatis server dari GitHub
Isi secret repo `CLASPRC_JSON` (isi `~/.clasprc.json` di Cloud Shell), `SCRIPT_ID`
(dari `.clasp.json`), `DEPLOYMENT_ID` (dari `.deployment-id`). Setiap perubahan
di `apps-script/` akan di-push dan di-redeploy otomatis.

## Catatan keamanan
- Web app Apps Script berakses "Siapa saja", jadi `KUNCI` adalah satu-satunya pengaman: pakai sandi panjang.
- Jangan commit `.clasprc.json` / `AI_KEY` (sudah di `.gitignore`).
- Foto LJK dikirim ke penyedia AI pilihan Anda; beri tahu pihak sekolah/siswa bila perlu.
