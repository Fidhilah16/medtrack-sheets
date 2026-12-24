const SHEETS_API_URL = 'https://script.google.com/macros/s/AKfycbytL1INTTHa_hDr6Gt1YsxqxgqDQfLSNlyacvNSarBCvrK-ZM9bscfamtIrr5-D-rda/exec';
const DB_CACHE_KEY = 'medtrack_db_cache_v2';

/**
 * Pembungkus fetch dengan batas waktu (timeout) agar aplikasi tidak macet saat sinyal lemah.
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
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

/**
 * Mengirim permintaan GET ke Google Apps Script dengan menyertakan token sesi aktif.
 */
async function apiGet(action, params = {}) {
  const session = getSession();
  const query = new URLSearchParams({ action, ...params });
  if (session && session.token) {
    query.set('token', session.token);
  }

  const res = await fetchWithTimeout(`${SHEETS_API_URL}?${query.toString()}`, {}, 10000);
  const data = await res.json();

  if (data.status === 'unauthorized') {
    clearLocalSession();
    window.location.replace('index.html');
    throw new Error(data.message || 'Sesi berakhir.');
  }
  return data;
}

/**
 * Mengirim permintaan POST ke Google Apps Script tanpa mode no-cors
 * sehingga respons konfirmasi penyimpanan dapat diverifikasi secara penuh.
 */
async function apiPost(payload) {
  const session = getSession();
  const bodyPayload = { ...payload };
  if (session && session.token && !bodyPayload.token) {
    bodyPayload.token = session.token;
  }

  const res = await fetchWithTimeout(SHEETS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(bodyPayload)
  }, 12000);

  const data = await res.json();

  if (data.status === 'unauthorized') {
    clearLocalSession();
    window.location.replace('index.html');
    throw new Error(data.message || 'Sesi berakhir.');
  }
  if (data.status !== 'success') {
    throw new Error(data.message || 'Terjadi kesalahan pada server.');
  }
  return data;
}

/**
 * Memuat data aplikasi menggunakan pola Stale-While-Revalidate.
 */
async function loadAppData(forceRefresh = false) {
  const cachedRaw = localStorage.getItem(DB_CACHE_KEY);
  const cachedData = cachedRaw ? JSON.parse(cachedRaw) : null;

  if (!forceRefresh && cachedData && Array.isArray(cachedData.obat) && cachedData.obat.length > 0) {
    apiGet('getAll').then(fresh => {
      if (fresh && fresh.status === 'success') {
        localStorage.setItem(DB_CACHE_KEY, JSON.stringify(fresh));
      }
    }).catch(() => {});
    return cachedData;
  }

  const fresh = await apiGet('getAll');
  if (fresh && fresh.status === 'success') {
    localStorage.setItem(DB_CACHE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  return cachedData || { obat: [], transaksi: [], supplier: [] };
}

/**
 * Menghapus cache lokal agar halaman berikutnya menarik data terbaru dari server.
 */
function invalidateDataCache() {
  localStorage.removeItem(DB_CACHE_KEY);
} 