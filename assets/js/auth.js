const SESSION_KEY = 'medtrack_session_v3';
const REVOKED_QUEUE_KEY = 'medtrack_revoked_tokens_queue';

/**
 * Mengambil dan memvalidasi masa berlaku token sesi yang tersimpan di sessionStorage.
 */
function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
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
 * Menyimpan token sesi, izin peran, dan profil terverifikasi hasil login server.
 */
function saveSession(loginResponse) {
  const sessionData = {
    token: loginResponse.token,
    expires_at: loginResponse.expires_at,
    permissions: loginResponse.permissions || {},
    user: loginResponse.user
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
}

/**
 * Menghapus seluruh data sesi dan cache pengguna dari penyimpanan lokal.
 */
function clearLocalSession() {
  const current = getSessionRawUnsafe();
  if (current && current.user && current.user.id_pengguna) {
    localStorage.removeItem(`medtrack_cache_${current.user.id_pengguna}`);
  }
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('medtrack_session_v2');
  localStorage.removeItem('medtrack_user');
  localStorage.removeItem('medtrack_db_cache_v2');
}

function getSessionRawUnsafe() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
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
  flushQueuedLogoutTokens();
  return session.user;
}

/**
 * Memeriksa izin pengelolaan stok (sumber utama dari permissions sesi server).
 */
function canManageStock(user) {
  const session = getSession();
  if (session && session.permissions && typeof session.permissions.can_manage_stock === 'boolean') {
    return session.permissions.can_manage_stock;
  }
  if (!user) return false;
  return ['Pemilik Toko Obat', 'Pemilik ke-2', 'Pengembang Software'].includes(user.role);
}

/**
 * Memeriksa izin melihat omzet & laporan keuangan (sumber utama dari permissions sesi server).
 */
function canViewReports(user) {
  const session = getSession();
  if (session && session.permissions && typeof session.permissions.can_view_reports === 'boolean') {
    return session.permissions.can_view_reports;
  }
  if (!user) return false;
  return ['Pemilik Toko Obat', 'Pemilik ke-2', 'Pengembang Software'].includes(user.role);
}

function queueTokenForRevocation(token) {
  if (!token) return;
  try {
    const existing = JSON.parse(localStorage.getItem(REVOKED_QUEUE_KEY) || '[]');
    if (!existing.includes(token)) {
      existing.push(token);
      localStorage.setItem(REVOKED_QUEUE_KEY, JSON.stringify(existing.slice(-10)));
    }
  } catch (e) {}
}

function flushQueuedLogoutTokens() {
  try {
    const queue = JSON.parse(localStorage.getItem(REVOKED_QUEUE_KEY) || '[]');
    if (!Array.isArray(queue) || queue.length === 0) return;
    localStorage.removeItem(REVOKED_QUEUE_KEY);
    queue.forEach(tok => {
      fetch(SHEETS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'logout', token: tok })
      }).catch(() => queueTokenForRevocation(tok));
    });
  } catch (e) {}
}

/**
 * Mengakhiri sesi di server dan membersihkan penyimpanan lokal.
 * Jika offline, sesi lokal langsung dihapus dan token dijadwalkan untuk dicabut saat online.
 */
async function executeLogout() {
  const session = getSession();
  const tokenToRevoke = session ? session.token : null;
  let serverRevoked = false;

  try {
    if (tokenToRevoke) {
      await apiPost({ action: 'logout', token: tokenToRevoke });
      serverRevoked = true;
    }
  } catch (e) {
    if (tokenToRevoke) {
      queueTokenForRevocation(tokenToRevoke);
    }
  }

  clearLocalSession();

  if (!serverRevoked && tokenToRevoke) {
    showToast('Offline: sesi lokal dihapus, pencabutan server dijadwalkan.', 'info');
    setTimeout(() => window.location.replace('index.html'), 700);
  } else {
    window.location.replace('index.html');
  }
}