import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Página provisória: a interface só começa depois do esboço aprovado (#91).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main style={{ fontFamily: 'system-ui', padding: '2rem', maxWidth: 480 }}>
      <h1>Em reconstrução</h1>
      <p>O jogo está sendo refeito do zero e volta em breve.</p>
    </main>
  </StrictMode>,
);
