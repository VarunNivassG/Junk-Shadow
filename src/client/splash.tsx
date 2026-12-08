import './styles/fonts';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Sheen } from './components/ObjectArt';
import { Splash } from './screens/Splash';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Sheen />
      <Splash />
    </StrictMode>,
  );
}
