const SHEETS_API_URL =
  "https://script.google.com/macros/s/AKfycbytL1INTTHa_hDr6Gt1YsxqxgqDQfLSNlyacvNSarBCvrK-ZM9bscfamtIrr5-D-rda/exec";

// Daftar 3 Pengguna Resmi Toko Obat Syifa
const USERS_DB = {
  wulan: {
    key: "wulan",
    nama_lengkap: "Ibu Siti Aun Wulandari",
    nama_profil: "Wulan",
    role: "Pemilik Toko Obat",
    toko: "Toko Obat Syifa",
    pin: "1122",
    avatar: "https://cdn-icons-png.flaticon.com/512/4140/4140047.png",
    badge_color: "bg-teal-50 text-teal-700 border-teal-200",
  },
  dawawi: {
    key: "dawawi",
    nama_lengkap: "Bapak Dawawi Joko Susilo",
    nama_profil: "Dawawi",
    role: "Pemilik ke-2",
    toko: "Toko Obat Syifa",
    pin: "3344",
    avatar: "https://cdn-icons-png.flaticon.com/512/4140/4140048.png",
    badge_color: "bg-sky-50 text-sky-700 border-sky-200",
  },
  akmal: {
    key: "akmal",
    nama_lengkap: "Rafi Akmal Fadhilah",
    nama_profil: "Akmal",
    role: "Pengembang Software",
    toko: "Toko Obat Syifa",
    pin: "1606",
    avatar: "https://cdn-icons-png.flaticon.com/512/4140/4140037.png",
    badge_color: "bg-amber-50 text-amber-700 border-amber-200",
  },
};

// Cek Sesi Login (Redirect ke index.html jika belum masuk)
function requireAuth() {
  const raw = localStorage.getItem("medtrack_user");
  if (!raw) {
    window.location.href = "index.html";
    return null;
  }
  return JSON.parse(raw);
}

function logoutUser() {
  localStorage.removeItem("medtrack_user");
  window.location.href = "index.html";
}

// Tarik Data dari Google Sheets (dengan Cache Instan)
async function fetchSheetsData(forceRefresh = false) {
  const cached = sessionStorage.getItem("medtrack_cache");
  if (cached && !forceRefresh) {
    // Tetap update di background agar sinkron
    refreshCacheBackground();
    return JSON.parse(cached);
  }
  const res = await fetch(`${SHEETS_API_URL}?action=getAll`);
  const data = await res.json();
  sessionStorage.setItem("medtrack_cache", JSON.stringify(data));
  return data;
}

async function refreshCacheBackground() {
  try {
    const res = await fetch(`${SHEETS_API_URL}?action=getAll`);
    const data = await res.json();
    sessionStorage.setItem("medtrack_cache", JSON.stringify(data));
  } catch (e) {}
}

// Kirim Data (Checkout / Tambah Stok) ke Google Sheets tanpa blokir CORS
async function postToSheets(payload) {
  await fetch(SHEETS_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  sessionStorage.removeItem("medtrack_cache");
}

// Render Header Profil Seragam
function renderTopHeader(user) {
  const headerEl = document.getElementById("appHeader");
  if (!headerEl || !user) return;
  headerEl.innerHTML = `
    <div class="flex items-center gap-3 min-w-0">
      <img src="${user.avatar}" alt="Profil" class="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 shrink-0 object-contain" />
      <div class="min-w-0">
        <p class="text-[10px] font-medium text-slate-400 leading-tight">Halo, Selamat Bertugas</p>
        <h2 class="text-sm font-extrabold text-slate-900 truncate leading-snug">
          ${user.nama_profil} · <span class="text-teal-700">${user.toko}</span>
        </h2>
        <p class="text-[11px] font-medium text-slate-400 truncate leading-tight mt-0.5">${user.role}</p>
      </div>
    </div>
    <button onclick="logoutUser()" title="Ganti Pengguna" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer transition">
      <i class="fa-solid fa-right-from-bracket text-xs"></i>
    </button>
  `;
}

// Render Bottom Navigation 4 Tab
function renderBottomNav(activePage) {
  const navEl = document.getElementById("bottomNav");
  if (!navEl) return;
  const menus = [
    { id: "beranda", label: "Beranda", icon: "fa-house", href: "beranda.html" },
    {
      id: "kasir",
      label: "Kasir",
      icon: "fa-cash-register",
      href: "kasir.html",
    },
    { id: "stok", label: "Stok", icon: "fa-pills", href: "stok.html" },
    {
      id: "laporan",
      label: "Laporan",
      icon: "fa-chart-pie",
      href: "laporan.html",
    },
  ];
  navEl.innerHTML = menus
    .map(
      (m) => `
    <a href="${m.href}" class="flex flex-col items-center gap-1 ${activePage === m.id ? "text-teal-600 font-extrabold" : "text-slate-400 font-semibold hover:text-slate-600"}">
      <i class="fa-solid ${m.icon} text-base"></i>
      <span class="text-[10px]">${m.label}</span>
    </a>
  `,
    )
    .join("");
}

function formatRupiah(num) {
  return "Rp " + (Number(num) || 0).toLocaleString("id-ID");
}
