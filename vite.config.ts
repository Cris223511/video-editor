import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// las cabeceras COOP y COEP aíslan la página, y solo así el navegador entrega SharedArrayBuffer, que
// ffmpeg.wasm necesita para convertir a los formatos poco comunes. en producción las pone vercel.json
const aislamiento = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // ffmpeg.wasm arma su worker con import.meta.url. si vite lo empaqueta por adelantado, esa ruta deja de
  // apuntar a su propio archivo y la carga se queda esperando sin dar error
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
  worker: { format: 'es' },
  server: { headers: aislamiento },
  preview: { headers: aislamiento },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  build: {
    target: 'es2022',
    // las librerías se separan del código propio: cambian mucho menos, así que el navegador las
    // reaprovecha entre versiones en lugar de descargarlo todo por cada retoque. rnnoise (el reductor de
    // ruido) es un wasm grande y solo se carga cuando se usa
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'animacion', test: /node_modules[\\/]framer-motion[\\/]/ },
            { name: 'interfaz', test: /node_modules[\\/](@radix-ui|sonner|react-resizable-panels|react-colorful)[\\/]/ },
            { name: 'iconos', test: /node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
})
