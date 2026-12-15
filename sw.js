/**
 * Service Worker (sw.js) แบบอัปเดตอัตโนมัติ 100% (ไม่ต้องเปิดแก้เลขเวอร์ชันเมื่อ Deploy)
 * รองรับ PWA เฉพาะฝั่งอาจารย์ (teacher.html) และแอดมิน (admin.html)
 * ส่วนหน้าเว็บนักเรียน/ผู้ปกครอง (index.html) ปล่อยให้ทำงานเป็นหน้าเว็บปกติ
 */

const CACHE_NAME = 'pdc-staff-pwa-auto-v1';

const CORE_ASSETS = [
  '/teacher.html',
  '/admin.html',
  '/icon.png',
  '/manifest-teacher.json',
  '/manifest-admin.json'
];

const NETWORK_ONLY_HOSTS = [
  'script.google.com',
  'script.googleusercontent.com',
  'drive.google.com',
  'tinyurl.com',
  'api.qrserver.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'no-store' })).catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('pdc-') && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch (e) {
    return;
  }

  // ข้ามโดเมนภายนอกทั้งหมด เพื่อให้ข้อมูลจาก Google Apps Script สดใหม่ 100%
  if (reqUrl.origin !== self.location.origin) return;
  if (NETWORK_ONLY_HOSTS.some((host) => reqUrl.hostname.includes(host))) return;

  // ปล่อยให้หน้านักเรียน/ผู้ปกครอง (index.html และ /) ทำงานเป็นหน้าเว็บปกติ 100%
  if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
    return;
  }

  // ดึงไฟล์เวอร์ชันใหม่ล่าสุดจาก Vercel ก่อนเสมอ (Network-First + no-store)
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, resClone).catch(() => null);
          });
        }
        return networkRes;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (cached) return cached;
        return new Response('ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ในขณะนี้ กรุณาตรวจสอบสัญญาณแล้วลองใหม่', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
  );
});
