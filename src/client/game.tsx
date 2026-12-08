import './styles/fonts';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Boundary } from './components/Boundary';
import { Sheen } from './components/ObjectArt';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Sheen />
      <Boundary><App /></Boundary>
    </StrictMode>,
  );
}
