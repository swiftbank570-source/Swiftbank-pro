import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const basePath = process.env.VITE_BASE_PATH || '/';
  const normalizedBase =
    basePath === './' || basePath.endsWith('/') ? basePath : `${basePath}/`;
  const pathSegmentsToKeep =
    normalizedBase === './'
      ? null
      : normalizedBase.split('/').filter(Boolean).length;

  const fallbackCloudName = !env.VITE_CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_CLOUD_NAME
    ? env.CLOUDINARY_CLOUD_NAME.trim()
    : '';

  return {
    base: normalizedBase,
    ...(fallbackCloudName
      ? {
          define: {
            'import.meta.env.VITE_CLOUDINARY_CLOUD_NAME': JSON.stringify(fallbackCloudName),
          },
        }
      : {}),
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and generates GitHub Pages SPA routing files
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }

          if (fs.existsSync(distDir)) {
            // Prevent GitHub Pages Jekyll processing
            fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

            // Generate 404.html SPA redirect for clean URLs on GitHub Pages
            const segmentsExpr =
              pathSegmentsToKeep === null
                ? "window.location.hostname.endsWith('.github.io') ? 1 : 0"
                : String(pathSegmentsToKeep);
            const html404 = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Swift Bank</title>
    <script>
      (function () {
        var pathSegmentsToKeep = ${segmentsExpr};
        var l = window.location;
        l.replace(
          l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
          l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/') + '/?/' +
          l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +
          (l.search ? '&' + l.search.slice(1).replace(/&/g, '~and~') : '') +
          l.hash
        );
      })();
    </script>
  </head>
  <body></body>
</html>
`;
            fs.writeFileSync(path.join(distDir, '404.html'), html404);
          }
        },
      },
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
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
