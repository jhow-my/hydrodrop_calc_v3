import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isDesktopApp =
  (window as unknown as {desktopApp?: {isDesktopApp?: boolean}}).desktopApp
    ?.isDesktopApp === true;

if (!isDesktopApp && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError(error) {
      // Service worker registration can fail inside restricted preview iframes; app still runs normally
      console.warn('Service worker registration skipped:', error);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
