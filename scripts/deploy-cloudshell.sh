#!/usr/bin/env bash
# Deploy server Apps Script dari Google Cloud Shell.
# Pemakaian:  bash scripts/deploy-cloudshell.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# 1. clasp (CLI Apps Script)
if ! command -v clasp >/dev/null 2>&1; then
  echo ">> Memasang clasp ..."
  npm install -g @google/clasp
fi

# 2. Login (sekali saja). Di Cloud Shell wajib --no-localhost.
if ! clasp show-authorized-user >/dev/null 2>&1; then
  echo ">> Login Google. Buka tautan yang muncul, izinkan, lalu tempel kode/URL balasan."
  clasp login --no-localhost
fi

# 3. Buat proyek Apps Script (sekali saja)
if [ ! -f .clasp.json ]; then
  echo ">> Membuat proyek Apps Script baru ..."
  clasp create-script --type standalone --title "Scan LJK Server" --rootDir apps-script
fi

# 4. Unggah kode (manifest ikut ditimpa agar akses web app = Siapa saja)
echo ">> Mengunggah kode ..."
clasp push -f

# 5. Terapkan sebagai aplikasi web (penerapan pertama / versi baru)
if [ -f .deployment-id ]; then
  ID=$(cat .deployment-id)
  echo ">> Memperbarui penerapan $ID ..."
  clasp redeploy "$ID" -d "update $(date +%F-%H%M)"
else
  echo ">> Membuat penerapan baru ..."
  OUT=$(clasp create-deployment -d "Scan LJK $(date +%F)")
  echo "$OUT"
  ID=$(echo "$OUT" | grep -o 'AKfycb[A-Za-z0-9_-]*' | head -n1 || true)
  [ -n "$ID" ] && echo "$ID" > .deployment-id
fi

if [ -n "${ID:-}" ]; then
  echo
  echo "=============================================================="
  echo " Alamat server (isi di aplikasi > Pengaturan):"
  echo " https://script.google.com/macros/s/$ID/exec"
  echo "=============================================================="
else
  echo "ID penerapan tidak terbaca. Jalankan: clasp list-deployments"
fi

echo
echo "LANGKAH MANUAL (hanya sekali) di editor Apps Script (clasp open-script):"
echo " 1. Setelan proyek > Properti skrip: KUNCI, AI_KEY (dan AI_PROVIDER/AI_MODEL bila perlu)."
echo " 2. Jalankan fungsi esaiUji_ sekali dan setujui izin."
