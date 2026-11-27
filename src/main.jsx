import React from 'react'
import { createRoot } from 'react-dom/client'
import App, { applicaZoom } from './App.jsx'
import './styles.css'

if ('serviceWorker' in navigator) {
  const base = import.meta.env.BASE_URL
  window.addEventListener('load', () => navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {}))
}

try { applicaZoom(localStorage.getItem('zoom')) } catch { /* ignora */ }
createRoot(document.getElementById('root')).render(<App />)
