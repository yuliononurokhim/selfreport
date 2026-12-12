import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initFirebaseAnalytics } from './lib/firebase';
import { AppErrorBoundary } from './components/AppErrorBoundary';

void initFirebaseAnalytics();

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
