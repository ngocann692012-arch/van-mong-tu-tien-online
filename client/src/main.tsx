import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/pixel.css';
import { installIosViewportGuards } from './utils/fullscreen';

installIosViewportGuards();

// build rev: thien-kiep-2
(window as unknown as { __VMTT_REV?: string }).__VMTT_REV = 'thien-kiep-2';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
