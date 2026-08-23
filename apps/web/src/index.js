import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './shared/styles/forms.css';
import App from './app/App';
import reportWebVitals from './reportWebVitals';
import { enregistrerServiceWorker } from './registerServiceWorker';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

reportWebVitals();
enregistrerServiceWorker();
