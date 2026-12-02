import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';

// 📱 Robust Mobile WebView Polyfills & Protection Layer
// This prevents crashes when running inside restricted sandboxed mobile WebViews (e.g. Capacitor, Cordova, WKWebView)
try {
  const testKey = '__sms_storage_test__';
  
  // 1. Safe LocalStorage & SessionStorage fallback (prevents DOMException SecurityError if blocked/disabled)
  try {
    window.localStorage.setItem(testKey, testKey);
    window.localStorage.removeItem(testKey);
  } catch (err) {
    console.warn("localStorage is blocked or unavailable in this environment. Initiating safe in-memory polyfill.");
    const memoryStore: Record<string, string> = {};
    const mockStorage: Storage = {
      getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
      setItem: (key: string, value: string) => { memoryStore[key] = String(value); },
      removeItem: (key: string) => { delete memoryStore[key]; },
      clear: () => { for (const k in memoryStore) delete memoryStore[k]; },
      key: (index: number) => Object.keys(memoryStore)[index] || null,
      length: 0
    };
    Object.defineProperty(mockStorage, 'length', {
      get: () => Object.keys(memoryStore).length
    });
    Object.defineProperty(window, 'localStorage', { value: mockStorage, configurable: true, writable: true });
  }

  try {
    window.sessionStorage.setItem(testKey, testKey);
    window.sessionStorage.removeItem(testKey);
  } catch (err) {
    const memoryStore: Record<string, string> = {};
    const mockStorage: Storage = {
      getItem: (key: string) => (key in memoryStore ? memoryStore[key] : null),
      setItem: (key: string, value: string) => { memoryStore[key] = String(value); },
      removeItem: (key: string) => { delete memoryStore[key]; },
      clear: () => { for (const k in memoryStore) delete memoryStore[k]; },
      key: (index: number) => Object.keys(memoryStore)[index] || null,
      length: 0
    };
    Object.defineProperty(mockStorage, 'length', {
      get: () => Object.keys(memoryStore).length
    });
    Object.defineProperty(window, 'sessionStorage', { value: mockStorage, configurable: true, writable: true });
  }

  // 2. Safe History API fallback (prevents SecurityError when running from file:// protocol on mobile)
  const originalReplaceState = window.history.replaceState;
  window.history.replaceState = function(state, title, url) {
    try {
      originalReplaceState.apply(this, [state, title, url]);
    } catch (err) {
      console.warn("history.replaceState is blocked in this environment (likely file:// protocol on mobile). Suppressing error to keep app functional.", err);
    }
  };

  const originalPushState = window.history.pushState;
  window.history.pushState = function(state, title, url) {
    try {
      originalPushState.apply(this, [state, title, url]);
    } catch (err) {
      console.warn("history.pushState is blocked in this environment. Suppressing error.", err);
    }
  };

  // 3. Safe Alert & Confirm protection (prevents freezing/crashing in basic Android/iOS webview containers)
  const originalAlert = window.alert;
  window.alert = function(message) {
    try {
      originalAlert(message);
    } catch (err) {
      console.warn("Native alert failed. Logging message to console:", message);
    }
  };

  const originalConfirm = window.confirm;
  window.confirm = function(message) {
    try {
      return originalConfirm(message);
    } catch (err) {
      console.warn("Native confirm blocked. Defaulting to 'true' to allow action to proceed:", message);
      return true; // Default to true so administrative reset/delete/setup workflows still work on mobile wraps
    }
  };
} catch (globalErr) {
  console.error("Failed to inject mobile webview polyfills:", globalErr);
}

import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
