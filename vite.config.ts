import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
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
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Inlines built JS & CSS into dist/index.html so dist works seamlessly on
      // Netlify, any custom domain/subpath, and direct local opening (file://).
      {
        name: 'inline-bundle-into-html',
        apply: 'build',
        enforce: 'post',
        generateBundle(_outputOptions, bundle): void {
          const htmlEntry = Object.values(bundle).find(
            (item) => item.type === 'asset' && item.fileName === 'index.html',
          );
          if (!htmlEntry || htmlEntry.type !== 'asset' || typeof htmlEntry.source !== 'string') {
            return;
          }

          let html = htmlEntry.source;
          const filesToDelete: string[] = [];

          for (const [fileName, item] of Object.entries(bundle)) {
            if (item.type === 'asset' && fileName.endsWith('.css')) {
              const cssText =
                typeof item.source === 'string'
                  ? item.source
                  : Buffer.from(item.source).toString('utf8');
              const safeCss = cssText.replace(/<\/(style)/gi, '<\\/$1');
              const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const linkRe = new RegExp(
                `<link[^>]*href=["'](?:\\.?\\/)?${escapedName}["'][^>]*>`,
                'i',
              );
              if (linkRe.test(html)) {
                html = html.replace(linkRe, () => `<style>${safeCss}</style>`);
                filesToDelete.push(fileName);
              }
            }

            if (item.type === 'chunk' && fileName.endsWith('.js') && item.isEntry) {
              const safeJs = item.code.replace(/<\/(script)/gi, '<\\/$1');
              const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const scriptRe = new RegExp(
                `<script[^>]*src=["'](?:\\.?\\/)?${escapedName}["'][^>]*><\\/script>`,
                'i',
              );
              if (scriptRe.test(html)) {
                html = html.replace(
                  scriptRe,
                  () => `<script type="module">${safeJs}</script>`,
                );
                filesToDelete.push(fileName);
              }
            }
          }

          htmlEntry.source = html;
          for (const f of filesToDelete) {
            delete bundle[f];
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
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
