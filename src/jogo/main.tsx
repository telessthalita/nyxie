import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import './jogo.css'
import { App } from './App'

createRoot(document.getElementById('jogo')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
