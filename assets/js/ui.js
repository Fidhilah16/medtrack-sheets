/**
 * Sanitasi string sebelum dimasukkan ke dalam DOM untuk mencegah serangan XSS.
 */
function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Mengambil tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu Asia/Jakarta (WIB)
 * menggunakan offset deterministik UTC+7 sebagai fallback agar tidak meleset di browser lama.
 */
function getTodayWIB() {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch (e) {}
  const wibDate = new Date(Date.now() + 7 * 3600 * 1000);
  return wibDate.toISOString().slice(0, 10);
}

/**
 * Memformat angka menjadi mata uang Rupiah Indonesia.
 */
function formatRupiah(num) {
  return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
}

/**
 * Menampilkan notifikasi toast non-blocking di bagian atas layar aplikasi.
 */
function showToast(message, type = 'info') {
  let toast = document.getElementById('medtrackToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'medtrackToast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    const shell = document.querySelector('.mobile-shell') || document.body;
    shell.appendChild(toast);
  }

  const styles = {
    info: 'bg-slate-900 text-white',
    success: 'bg-teal-600 text-white',
    error: 'bg-rose-600 text-white'
  };

  toast.className = `fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-[360px] w-[90%] px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg text-center transition-opacity duration-200 pointer-events-none ${styles[type] || styles.info}`;
  toast.textContent = message;
  toast.style.opacity = '1';

  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.style.opacity = '0';
  }, 2800);
}

/**
 * Membentuk tautan WhatsApp otomatis lengkap dengan template pesan restock ke supplier.
 */
function buildWaSupplierUrl(supplier, namaObat, sisaStok, satuan) {
  if (!supplier || !supplier.no_wa) return '#';
  const cleanPhone = String(supplier.no_wa).replace(/[^0-9]/g, '');
  const teks = `Halo *${supplier.nama_supplier}*, kami dari *Toko Obat Syifa* ingin menanyakan stok / melakukan pemesanan ulang untuk produk:\n\n• *${namaObat}* (Sisa stok saat ini: ${sisaStok} ${satuan})\n\nMohon info ketersediaannya ya. Terima kasih.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(teks)}`;
}

/**
 * Merender header profil pengguna aktif di bagian atas dashboard.
 */
function renderTopHeader(user) {
  const headerEl = document.getElementById('appHeader');
  if (!headerEl || !user) return;
  headerEl.innerHTML = `
    <div class="flex items-center gap-3 min-w-0">
      <img src="${escapeHTML(user.avatar)}" alt="Foto profil ${escapeHTML(user.nama_profil)}" class="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 shrink-0 object-contain" />
      <div class="min-w-0">
        <p class="text-[10px] font-medium text-slate-400 leading-tight">Halo, Selamat Bertugas</p>
        <h2 class="text-sm font-extrabold text-slate-900 truncate leading-snug">
          ${escapeHTML(user.nama_profil)} · <span class="text-teal-700">${escapeHTML(user.toko || 'Toko Obat Syifa')}</span>
        </h2>
        <p class="text-[11px] font-medium text-slate-400 truncate leading-tight mt-0.5">${escapeHTML(user.role)}</p>
      </div>
    </div>
    <button type="button" onclick="confirmLogoutDialog()" aria-label="Keluar dari akun" title="Keluar Akun" class="w-9 h-9 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center shrink-0 cursor-pointer transition">
      <i class="fa-solid fa-right-from-bracket text-xs"></i>
    </button>
  `;
}

/**
 * Merender bilah navigasi bawah 4 tab utama.
 */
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
    <a href="${m.href}" aria-current="${activePage === m.id ? 'page' : 'false'}" class="flex flex-col items-center gap-1 py-1 px-2 ${activePage === m.id ? 'text-teal-600 font-extrabold' : 'text-slate-400 font-semibold hover:text-slate-600'}">
      <i class="fa-solid ${m.icon} text-base"></i>
      <span class="text-[10px]">${m.label}</span>
    </a>
  `).join('');
}