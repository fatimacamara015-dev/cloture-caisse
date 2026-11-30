import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // Version en ligne : https://fatimacamara015-dev.github.io/cloture-caisse/
  // Le chemin s'applique au build et à son aperçu (`vite preview`) ; en développement, l'app reste servie à la racine.
  base: command === 'build' || isPreview ? '/cloture-caisse/' : '/',
  server: {
    // Codespaces : écouter en IPv4 et accepter l'adresse de redirection de port.
    host: '127.0.0.1',
    allowedHosts: ['.app.github.dev'],
  },
}))
