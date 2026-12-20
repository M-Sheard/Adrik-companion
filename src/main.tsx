import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { DiceSessionProvider } from './components/DiceSession.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DiceSessionProvider>
      <App />
    </DiceSessionProvider>
  </StrictMode>,
)
