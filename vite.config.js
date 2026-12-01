// =============================================================
// Configuration de Vite (l'outil qui lance le serveur de dev
// et fabrique la version finale du site).
// =============================================================
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Le plugin React permet à Vite de comprendre la syntaxe JSX
  // (le "HTML dans le JavaScript" utilisé par React).
  plugins: [react()],
  server: {
    // Équivalent de l'option --host du package.json :
    // le site devient accessible depuis les autres appareils
    // du même réseau Wi-Fi (ex. votre téléphone).
    host: true,
    // Mode API (npm run dev:api) : /api est transmis à l'API locale (server/).
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
})
