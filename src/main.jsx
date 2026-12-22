import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './styles.css';

const updateServiceWorker = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(
      new CustomEvent('nios:sw-update', {
        detail: { applyUpdate: () => updateServiceWorker(true) }
      })
    );
  },
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('nios:offline-ready'));
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Periodically check for updated builds while online
    setInterval(() => {
      if (navigator.onLine) {
        registration.update().catch(() => {});
      }
    }, 60 * 60 * 1000);
  }
});

window.__niosApplySwUpdate = () => updateServiceWorker(true);

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
