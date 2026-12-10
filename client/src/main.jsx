import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppProvider, useApp } from './state/AppState';
import { Toasts } from './components/ui';
import './index.css';

function ToastHost() {
  const { toasts, dismissToast } = useApp();
  return <Toasts toasts={toasts} onDismiss={dismissToast} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
        <ToastHost />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
);
