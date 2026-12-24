const SHEETS_API_URL = 'https://script.google.com/macros/s/AKfycbytL1INTTHa_hDr6Gt1YsxqxgqDQfLSNlyacvNSarBCvrK-ZM9bscfamtIrr5-D-rda/exec';
const CACHE_TTL_MS = 5 * 60 * 1000; // TTL 5 menit per akun pengguna (CACHE-001)

/**
 * Menghasilkan kunci cache terpisah per pengguna aktif agar data tidak bocor antar akun.
 */
function getUserCacheKey() {
  const session = getSession();
  const userId = (session && session.user && session.user.id_pengguna) ? session.user.id_pengguna : 'anon';
  return `medtrack_cache_${userId}`;
}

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
 * Mengirim permintaan POST ke Google Apps Script dengan respons JSON terverifikasi.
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

function readValidCache() {
  try {
    const key = getUserCacheKey();
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.cached_at || !parsed.data || !Array.isArray(parsed.data.obat)) {
      localStorage.removeItem(key);
      return null;
    }
    if (Date.now() - Number(parsed.cached_at) > CACHE_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch (e) {
    localStorage.removeItem(getUserCacheKey());
    return null;
  }
}

function writeValidCache(data) {
  try {
    localStorage.setItem(getUserCacheKey(), JSON.stringify({
      cached_at: Date.now(),
      data: data
    }));
  } catch (e) {}
}

/**
 * Memuat data aplikasi per akun dengan TTL 5 menit serta callback pembaruan UI saat revalidasi selesai.
 */
async function loadAppData(options = {}) {
  const { forceRefresh = false, endpoint = 'getAll', onRevalidated = null } =
    typeof options === 'boolean' ? { forceRefresh: options } : options;

  const cachedEntry = !forceRefresh ? readValidCache() : null;

  if (cachedEntry && cachedEntry.data.obat.length > 0) {
    apiGet(endpoint).then(fresh => {
      if (fresh && fresh.status === 'success') {
        writeValidCache(fresh);
        if (typeof onRevalidated === 'function') {
          onRevalidated(fresh);
        }
      }
    }).catch(() => {});
    return { ...cachedEntry.data, _fromCache: true, _cachedAt: cachedEntry.cached_at };
  }

  const fresh = await apiGet(endpoint);
  if (fresh && fresh.status === 'success') {
    writeValidCache(fresh);
    return { ...fresh, _fromCache: false, _cachedAt: Date.now() };
  }

  return (cachedEntry && cachedEntry.data) || { obat: [], transaksi: [], supplier: [] };
}

/**
 * Menghapus cache lokal akun aktif agar halaman berikutnya menarik data terbaru dari server.
 */
function invalidateDataCache() {
  localStorage.removeItem(getUserCacheKey());
}