import { networkInterfaces } from 'node:os'
import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

const hosts = Object.values(networkInterfaces()).flat()
  .filter(n => n?.family === 'IPv4' && !n.internal)
  .map(n => n!.address)

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0', port: 5173,
    fs: { deny: ['**/.local/**', '**/.git/**', '**/.env*', '**/*.{crt,pem}'] },
  },
  plugins: [
    basicSsl({ name: 'cosmic-pond', domains: ['localhost', '127.0.0.1', ...hosts] }),
    {
      name: 'pond-addresses',
      configureServer(server) {
        server.httpServer?.once('listening', () => {
          const addr = server.httpServer?.address()
          if (!addr || typeof addr === 'string') return
          if (addr.address==='0.0.0.0') for (const host of hosts) console.log('Quest 3S    https://' + host + ':' + addr.port + '/')
          console.log('画圈模拟    https://localhost:' + addr.port + '/?sim=1')
          console.log('玩具陈列    https://localhost:' + addr.port + '/?showcase=1')
        })
      },
    },
  ],
  build: {
    modulePreload: false,
    // Cache Three independently on the headset. The offline preview re-links
    // these same two chunks into one script suitable for file://.
    rollupOptions: { output: { manualChunks(id) {
      if(id.includes('/node_modules/three/')) return 'three'
      if(id.includes('/interface/fish-') && id.includes('.webp'))return 'portraits'
    } } },
  },
})
