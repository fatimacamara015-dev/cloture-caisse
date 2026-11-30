import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Codespaces : écouter en IPv4 et accepter l'adresse de redirection de port.
    host: '127.0.0.1',
    allowedHosts: ['.app.github.dev'],
  },
})
