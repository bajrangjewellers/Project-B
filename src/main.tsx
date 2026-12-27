import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { LanguageProvider } from './lib/i18n';
import './index.css';

function detectRouterBasename(): string | undefined {
  if (typeof document === 'undefined') return undefined;

  const moduleScript = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/"]',
  );
  if (moduleScript?.src) {
    try {
      const scriptPath = new URL(moduleScript.src, window.location.href).pathname;
      const assetsIdx = scriptPath.indexOf('/assets/');
      if (assetsIdx > 0) {
        return scriptPath.slice(0, assetsIdx);
      }
    } catch {
      // Ignore malformed script URL and continue to fallback check
    }
  }

  const baseEl = document.querySelector<HTMLBaseElement>('base[href]');
  if (baseEl?.getAttribute('href')) {
    try {
      const basePath = new URL(baseEl.href, window.location.href).pathname.replace(/\/+$/, '');
      if (basePath && basePath !== '/') {
        return basePath;
      }
    } catch {
      // Ignore malformed base href
    }
  }

  return undefined;
}

const basename = detectRouterBasename();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
);
