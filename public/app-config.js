// Konfigurasi Runtime API untuk deployment non-Vercel (cPanel / Rumahweb)
// Biarkan kosong ("") untuk:
// - Mode Vercel (rewrite via vercel.json), ATAU
// - Mode auto-deteksi Rumahweb (https://api.<domain-utama>) bila build dengan VITE_USE_DIRECT_API=true
// Isi eksplisit jika subdomain API Anda berbeda, contoh:
// window.__XFIVE_API_URL__ = "https://api.domainanda.com";
window.__XFIVE_API_URL__ = window.__XFIVE_API_URL__ || "";
