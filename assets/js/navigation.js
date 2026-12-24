/**
 * Mengelola tombol Back Android, penutupan modal bertingkat, dan perlindungan keranjang.
 */
function initMobileNavigation(options = {}) {
  const { isDashboard = false, onBackGuard = null } = options;

  history.pushState({ medtrack_guard: true }, '', location.href);

  window.addEventListener('popstate', function () {
    // 1. Jika ada modal terbuka, tutup modal terlebih dahulu
    const openModals = Array.from(document.querySelectorAll('.app-modal:not(.hidden)'));
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      topModal.classList.add('hidden');
      history.pushState({ medtrack_guard: true }, '', location.href);
      return;
    }

    // 2. Di Dashboard: tombol Back tidak memicu logout maupun kembali ke halaman PIN
    if (isDashboard) {
      history.pushState({ medtrack_guard: true }, '', location.href);
      showToast('Gunakan tombol keluar di pojok kanan atas untuk logout.', 'info');
      return;
    }

    // 3. Jalankan penjaga halaman khusus (misalnya konfirmasi keranjang belum dibayar)
    if (typeof onBackGuard === 'function' && onBackGuard()) {
      history.pushState({ medtrack_guard: true }, '', location.href);
      return;
    }

    // 4. Halaman sekunder lain kembali dengan rapi ke Dashboard
    window.location.replace('beranda.html');
  });
}

/**
 * Menampilkan dialog bottom-sheet konfirmasi sebelum mengakhiri sesi akun kasir.
 */
function confirmLogoutDialog() {
  let modal = document.getElementById('logoutConfirmModal');
  if (!modal) {
    const shell = document.querySelector('.mobile-shell') || document.body;
    shell.insertAdjacentHTML('beforeend', `
      <div id="logoutConfirmModal" class="app-modal hidden fixed inset-0 bg-slate-900/60 z-50 flex items-end justify-center">
        <div class="w-full max-w-[412px] bg-white rounded-t-3xl p-5 space-y-4">
          <div class="w-10 h-1 bg-slate-300 rounded-full mx-auto"></div>
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-right-from-bracket text-base"></i>
            </div>
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">Keluar dari Akun Kasir?</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Token sesi akan dihapus dan Anda perlu memasukkan PIN lagi untuk masuk.</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="document.getElementById('logoutConfirmModal').classList.add('hidden')" class="h-11 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700 cursor-pointer">
              Batal
            </button>
            <button type="button" id="btnConfirmLogoutAction" onclick="handleLogoutClick()" class="h-11 rounded-xl bg-rose-600 text-xs font-extrabold text-white cursor-pointer">
              Ya, Logout
            </button>
          </div>
        </div>
      </div>
    `);
    modal = document.getElementById('logoutConfirmModal');
  }
  modal.classList.remove('hidden');
}

async function handleLogoutClick() {
  const btn = document.getElementById('btnConfirmLogoutAction');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menutup sesi...';
  }
  await executeLogout();
}