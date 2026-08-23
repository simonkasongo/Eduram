export function enregistrerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const url = `${process.env.PUBLIC_URL || ''}/service-worker.js`;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(url).catch(() => {
      /* L'installation PWA n'est pas bloquante en développement. */
    });
  });
}
