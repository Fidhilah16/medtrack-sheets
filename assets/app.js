const SHEETS_API_URL = 'https://script.google.com/macros/s/AKfycbytL1INTTHa_hDr6Gt1YsxqxgqDQfLSNlyacvNSarBCvrK-ZM9bscfamtIrr5-D-rda/exec';

// Daftar 3 Pengguna Resmi Toko Obat Syifa
const USERS_DB = {
  wulan: {
    key: 'wulan',
    nama_lengkap: 'Ibu Siti Aun Wulandari',
    nama_profil: 'Wulan',
    role: 'Pemilik Toko Obat',
    toko: 'Toko Obat Syifa',
    pin: '1122',
    avatar: 'https://cdn-icons-png.flaticon.com/512/4140/4140047.png',
    badge_color: 'bg-teal-50 text-teal-700 border-teal-200'
  },
  dawawi: {
    key: 'dawawi',
    nama_lengkap: 'Bapak Dawawi Joko Susilo',
    nama_profil: 'Dawawi',
    role: 'Pemilik ke-2',
    toko: 'Toko Obat Syifa',
    pin: '3344',
    avatar: 'https://cdn-icons-png.flaticon.com/512/4140/4140048.png',
    badge_color: 'bg-sky-50 text-sky-700 border-sky-200'
  },
  akmal: {
    key: 'akmal',
    nama_lengkap: 'Rafi Akmal Fadhilah',
    nama_profil: 'Akmal',
    role: 'Pengembang Software',
    toko: 'Toko Obat Syifa',
    pin: '1606',
    avatar: 'https://cdn-icons-png.flaticon.com/512/4140/4140037.png',
    badge_color: 'bg-amber-50 text-amber-700 border-amber-200'
  }
};

function requireAuth() {
  const raw = localStorage.getItem('medtrack_user');
  if (!raw) {
    window.location.replace('index.html');
    return null;
  }
  return JSON.parse(raw);
}

function logoutUser() {
  localStorage.removeItem('medtrack_user');
  window.location.replace('index.html');
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

// Tarik data dengan cache localStorage + otomatis perbarui jika struktur supplier belum ada
async function fetchSheetsData() {
  const cachedRaw = localStorage.getItem('medtrack_db_cache');
  const cachedData = cachedRaw ? JSON.parse(cachedRaw) : null;

  if (
    cachedData &&
    Array.isArray(cachedData.obat) &&
    cachedData.obat.length > 0 &&
    Array.isArray(cachedData.supplier)
  ) {
    refreshCacheBackground();
    return cachedData;
  }

  try {
    const res = await fetchWithTimeout(`${SHEETS_API_URL}?action=getAll`, {}, 8000);
    const data = await res.json();
    if (data && data.obat) {
      localStorage.setItem('medtrack_db_cache', JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('Koneksi Google Sheets lambat/timeout:', err);
  }

  return cachedData || { obat: [], transaksi: [], supplier: [] };
}

async function refreshCacheBackground() {
  try {
    const res = await fetchWithTimeout(`${SHEETS_API_URL}?action=getAll`, {}, 8000);
    const data = await res.json();
    if (data && data.obat) {
      localStorage.setItem('medtrack_db_cache', JSON.stringify(data));
    }
  } catch (e) {}
}

// Kirim Data ke Google Sheets + Update Cache Lokal Seketika
async function postToSheets(payload) {
  const cachedRaw = localStorage.getItem('medtrack_db_cache');
  if (cachedRaw) {
    const db = JSON.parse(cachedRaw);
    if (payload.action === 'checkout') {
      db.transaksi = db.transaksi || [];
      db.transaksi.push({
        id_nota: payload.id_nota,
        waktu: payload.waktu,
        kasir: payload.kasir,
        ringkasan_item: payload.ringkasan_item,
        total: payload.total,
        metode: payload.metode
      });
      (payload.items || []).forEach(it => {
        const target = (db.obat || []).find(o => String(o.id) === String(it.id));
        if (target) target.stok = Math.max(0, Number(target.stok) - Number(it.qty));
      });
    } else if (payload.action === 'tambahStok') {
      db.obat = db.obat || [];
      db.obat.push({
        id: Date.now(),
        nama: payload.nama,
        satuan: payload.satuan,
        stok: payload.stok,
        harga: payload.harga,
        rak: payload.rak,
        tgl_expired: payload.tgl_expired,
        id_supplier: payload.id_supplier || ''
      });
    }
    localStorage.setItem('medtrack_db_cache', JSON.stringify(db));
  }

  try {
    await fetchWithTimeout(SHEETS_API_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }, 8000);
  } catch (e) {}
}

// Buat link WhatsApp otomatis dengan pesan template restock
function buildWaSupplierUrl(supplier, namaObat, sisaStok, satuan) {
  if (!supplier || !supplier.no_wa) return '#';
  const cleanPhone = String(supplier.no_wa).replace(/[^0-9]/g, '');
  const teks = `Halo *${supplier.nama_supplier}*, kami dari *Toko Obat Syifa* ingin menanyakan stok / melakukan pemesanan ulang untuk produk:\n\n• *${namaObat}* (Sisa stok saat ini: ${sisaStok} ${satuan})\n\nMohon info ketersediaannya ya. Terima kasih.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(teks)}`;
}

function renderTopHeader(user) {
  const headerEl = document.getElementById('appHeader');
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
    <button type="button" onclick="openLogoutModal()" title="Keluar Akun" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer transition">
      <i class="fa-solid fa-right-from-bracket text-xs"></i>
    </button>
  `;
}

function renderBottomNav(activePage) {
  const navEl = document.getElementById('bottomNav');
  if (!navEl) return;
  const menus = [
    { id: 'beranda', label: 'Beranda', icon: 'fa-house', href: 'beranda.html' },
    { id: 'kasir', label: 'Kasir', icon: 'fa-cash-register', href: 'kasir.html' },
    { id: 'stok', label: 'Stok', icon: 'fa-pills', href: 'stok.html' },
    { id: 'laporan', label: 'Laporan', icon: 'fa-chart-pie', href: 'laporan.html' }
  ];
  navEl.innerHTML = menus.map(m => `
    <a href="${m.href}" class="flex flex-col items-center gap-1 ${activePage === m.id ? 'text-teal-600 font-extrabold' : 'text-slate-400 font-semibold hover:text-slate-600'}">
      <i class="fa-solid ${m.icon} text-base"></i>
      <span class="text-[10px]">${m.label}</span>
    </a>
  `).join('');
}

function setupDashboardBackGuard() {
  const shell = document.querySelector('.mobile-shell');
  if (shell && !document.getElementById('logoutConfirmModal')) {
    const modalHtml = `
      <div id="logoutConfirmModal" class="hidden fixed inset-0 bg-slate-900/60 z-50 flex items-end justify-center">
        <div class="w-full max-w-[412px] bg-white rounded-t-3xl p-5 space-y-4">
          <div class="w-10 h-1 bg-slate-300 rounded-full mx-auto"></div>
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-right-from-bracket text-base"></i>
            </div>
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">Keluar dari Akun Kasir?</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Sesi aktif akan ditutup dan Anda harus memasukkan PIN lagi untuk masuk.</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeLogoutModal()" class="h-11 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700 cursor-pointer">
              Batal
            </button>
            <button type="button" onclick="logoutUser()" class="h-11 rounded-xl bg-rose-600 text-xs font-extrabold text-white cursor-pointer">
              Ya, Logout
            </button>
          </div>
        </div>
      </div>
    `;
    shell.insertAdjacentHTML('beforeend', modalHtml);
  }

  history.pushState({ page: 'beranda_guard' }, '', location.href);

  window.addEventListener('popstate', function () {
    history.pushState({ page: 'beranda_guard' }, '', location.href);
    openLogoutModal();
  });
}

function openLogoutModal() {
  const modal = document.getElementById('logoutConfirmModal');
  if (modal) {
    modal.classList.remove('hidden');
  } else if (confirm('Keluar dari akun kasir saat ini?')) {
    logoutUser();
  }
}

function closeLogoutModal() {
  const modal = document.getElementById('logoutConfirmModal');
  if (modal) modal.classList.add('hidden');
}

function formatRupiah(num) {
  return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
}
