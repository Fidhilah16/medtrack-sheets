/**
 * Mengelola navigasi mobile (NAV-001):
 * - Mencegah halaman terproteksi tampil dari bfcache setelah logout (pageshow)
 * - Menutup modal terbuka terlebih dahulu saat tombol Back ditekan
 * - Melindungi keranjang kasir pada tombol Back, link navigasi, dan refresh/tutup tab
 * - Menghindari history guard berulang di dashboard
 */
function initMobileNavigation(options = {}) {
  const { isDashboard = false, onBackGuard = null } = options;

  // Validasi ulang sesi jika halaman dipulihkan dari cache riwayat browser (Back setelah logout)
  window.addEventListener('pageshow', function (event) {
    if (event.persisted && !getSession()) {
      document.body.style.display = 'none';
      window.location.replace('index.html');
    }
  });

  // Pasang state guard hanya untuk halaman non-dashboard yang membutuhkan kontrol Back khusus
  if (!isDashboard) {
    history.replaceState({ medtrack_base: true }, '', location.href);
    history.pushState({ medtrack_nav_guard: true }, '', location.href);
  }

  window.addEventListener('popstate', function () {
    // 1. Jika ada modal terbuka, tutup modal teratas terlebih dahulu
    const openModals = Array.from(document.querySelectorAll('.app-modal:not(.hidden)'));
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      topModal.classList.add('hidden');
      if (!isDashboard) {
        history.pushState({ medtrack_nav_guard: true }, '', location.href);
      }
      return;
    }

    // 2. Di Dashboard: biarkan perilaku browser wajar tanpa memicu logout atau layar PIN
    if (isDashboard) {
      return;
    }

    // 3. Jalankan penjaga halaman khusus (misalnya konfirmasi keranjang belum dibayar di kasir)
    if (typeof onBackGuard === 'function' && onBackGuard()) {
      history.pushState({ medtrack_nav_guard: true }, '', location.href);
      return;
    }

    // 4. Halaman sekunder lain kembali dengan rapi ke Dashboard
    window.location.replace('beranda.html');
  });
}

/**
 * Membuka modal bottom-sheet dan menyelaraskan state riwayat agar tombol Back menutup modal.
 */
function openAppModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('hidden');
  history.pushState({ medtrack_modal: modalId }, '', location.href);
}

/**
 * Menutup modal bottom-sheet secara eksplisit melalui tombol UI.
 */
function closeAppModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  if (history.state && history.state.medtrack_modal === modalId) {
    history.back();
  }
}

/**
 * Melindungi perubahan yang belum disimpan (keranjang kasir) pada seluruh jalur keluar:
 * link internal, bottom navigation, maupun refresh/tutup tab.
 */
function protectUnsavedChanges(hasChangesFn, onPromptNavigate) {
  document.addEventListener('click', function (e) {
    const anchor = e.target.closest('a[href]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || anchor.target === '_blank') return;

    if (typeof hasChangesFn === 'function' && hasChangesFn()) {
      e.preventDefault();
      if (typeof onPromptNavigate === 'function') {
        onPromptNavigate(href);
      }
    }
  });

  window.addEventListener('beforeunload', function (e) {
    if (typeof hasChangesFn === 'function' && hasChangesFn()) {
      e.preventDefault();
      e.returnValue = '';
    }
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
        <div class="w-full max-w-[412px] bg-white rounded-t-3xl p-5 space-y-4 max-h-[85dvh] overflow-y-auto">
          <div class="w-10 h-1 bg-slate-300 rounded-full mx-auto"></div>
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <i class="fa-solid fa-right-from-bracket text-base"></i>
            </div>
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">Keluar dari Akun Kasir?</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Token sesi akan dicabut dan Anda perlu memasukkan PIN lagi untuk masuk.</p>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onclick="closeAppModal('logoutConfirmModal')" class="h-11 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700 cursor-pointer">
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
  openAppModal('logoutConfirmModal');
}

async function handleLogoutClick() {
  const btn = document.getElementById('btnConfirmLogoutAction');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menutup sesi...';
  }
  await executeLogout();
}