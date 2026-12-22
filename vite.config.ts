import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, Plugin} from 'vite';

/**
 * Stamps dist/sw.js with a unique build version on every production build so
 * browsers always detect a byte-different Service Worker, evict outdated
 * caches safely, and activate the latest HTML/JS/CSS without manual hard refresh.
 */
function coatcSwVersionPlugin(): Plugin {
  return {
    name: 'coatc-sw-version',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const hash = crypto.createHash('sha256');
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        hash.update(fs.readFileSync(indexPath));
      }

      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const assetFiles = fs.readdirSync(assetsDir).sort();
        hash.update(assetFiles.join('|'));
      }

      const shortHash = hash.digest('hex').slice(0, 8);
      const stamp = Date.now().toString(36);
      const version = `v2-${shortHash}-${stamp}`;

      const swContent = fs.readFileSync(swPath, 'utf8');
      const updated = swContent.replace(/__COATC_BUILD_VERSION__/g, version);
      fs.writeFileSync(swPath, updated, 'utf8');
    },
  };
}

function coatcNoCacheHeadersPlugin(): Plugin {
  const applyHeaders = (
    reqUrl: string | undefined,
    setHeader: (name: string, value: string) => void
  ) => {
    const cleanUrl = (reqUrl || '').split('?')[0];
    if (cleanUrl === '/sw.js' || cleanUrl === '/service-worker.js') {
      setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      setHeader('Pragma', 'no-cache');
      setHeader('Expires', '0');
    } else if (
      cleanUrl === '/' ||
      cleanUrl === '/index.html' ||
      cleanUrl === '/manifest.json'
    ) {
      setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  };

  return {
    name: 'coatc-no-cache-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        applyHeaders(req.url, (k, v) => res.setHeader(k, v));
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        applyHeaders(req.url, (k, v) => res.setHeader(k, v));
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      coatcSwVersionPlugin(),
      coatcNoCacheHeadersPlugin(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
