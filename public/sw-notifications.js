// Service Worker Web Push & notification click handler (imported by Workbox sw.js in prod, registered directly in dev)
const SAFE_GROUP_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeSafePath(raw) {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return '/';
  }
  return trimmed;
}

function sanitizeText(raw, maxLen, fallback) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

self.addEventListener('push', (event) => {
  const payload = {
    title: 'Кадр',
    body: 'Новое уведомление в группе',
    tag: undefined,
    groupId: null,
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        payload.title = sanitizeText(parsed.title, 140, payload.title);
        payload.body = sanitizeText(parsed.body, 600, payload.body);
        if (typeof parsed.tag === 'string' && parsed.tag.trim()) {
          payload.tag = sanitizeText(parsed.tag, 128, undefined);
        }
        if (typeof parsed.groupId === 'string' && SAFE_GROUP_ID_PATTERN.test(parsed.groupId.trim())) {
          payload.groupId = parsed.groupId.trim();
        }
        payload.url = sanitizeSafePath(parsed.url);
      }
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = sanitizeText(text, 600, payload.body);
      } catch {
        // Keep default payload
      }
    }
  }

  const options = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    data: {
      url: payload.url,
      groupId: payload.groupId,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = sanitizeSafePath(data.url);
  const safeGroupId =
    typeof data.groupId === 'string' && SAFE_GROUP_ID_PATTERN.test(data.groupId.trim())
      ? data.groupId.trim()
      : null;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if (safeGroupId) {
            client.postMessage({
              type: 'KADR_OPEN_GROUP',
              groupId: safeGroupId,
            });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
