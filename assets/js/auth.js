const SESSION_KEY = 'medtrack_session_v2';

/**
 * Mengambil dan memvalidasi masa berlaku token sesi yang tersimpan di browser.
 */
function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.token || !session.user) return null;
    if (session.expires_at && new Date(session.expires_at) <= new Date()) {
      clearLocalSession();
      return null;
    }
    return session;
  } catch (e) {
    clearLocalSession();
    return null;
  }
}

/**
 * Menyimpan token sesi dan profil terverifikasi hasil respons login server.
 */
function saveSession(loginResponse) {
  const sessionData = {
    token: loginResponse.token,
    expires_at: loginResponse.expires_at,
    user: loginResponse.user
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
}

/**
 * Menghapus seluruh data sesi dan cache dari penyimpanan lokal.
 */
function clearLocalSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('medtrack_user');
  localStorage.removeItem(DB_CACHE_KEY);
}

/**
 * Penjaga halaman terproteksi: mengalihkan ke index.html jika belum login.
 */
function requireAuth() {
  const session = getSession();
  if (!session) {
    window.location.replace('index.html');
    return null;
  }
  return session.user;
}

/**
 * Memeriksa apakah peran pengguna berhak mengelola stok dan melihat rekap keuangan.
 */
function canManageStockAndReports(user) {
  if (!user) return false;
  const privileged = ['Pemilik Toko Obat', 'Pemilik ke-2', 'Pengembang Software'];
  return privileged.includes(user.role);
}

/**
 * Mengakhiri sesi di server dan membersihkan penyimpanan lokal.
 */
async function executeLogout() {
  const session = getSession();
  try {
    if (session && session.token) {
      await apiPost({ action: 'logout', token: session.token });
    }
  } catch (e) {
    // Tetap lanjutkan pembersihan lokal meskipun sedang offline
  }
  clearLocalSession();
  window.location.replace('index.html');
}