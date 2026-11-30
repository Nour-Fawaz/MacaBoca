import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@mantine/core/styles.css';
import '@mantine/charts/styles.css';
import './global.css';
import { MantineProvider } from '@mantine/core';
import { theme } from './theme';
import App from './App';
import { StoreProvider } from './data/StoreProvider';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <StoreProvider>
        <App />
      </StoreProvider>
    </MantineProvider>
  </StrictMode>,
);
