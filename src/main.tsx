import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
/* Self-hosted variable fonts: one file per subset, no render-blocking request
   to a third party, and no separate weight files to load. */
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/spline-sans-mono'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)