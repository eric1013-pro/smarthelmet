import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'dist-standalone');
const targetHtml = path.join(rootDir, 'SmartHelmet_CAD.html');
const parentCopyHtml = path.resolve(rootDir, '..', 'SmartHelmet_CAD.html');

async function buildStandalone() {
  console.log('1) Building single-bundle IIFE via Vite...');
  await build({
    root: rootDir,
    configFile: false,
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      minify: 'esbuild',
      rolldownOptions: {
        output: {
          format: 'iife',
          name: 'SmartHelmetApp',
          codeSplitting: false,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  // Collect generated JS & CSS
  const distFiles = fs.readdirSync(outDir);
  const findAssets = (dir) => {
    const found = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) found.push(...findAssets(full));
      else found.push(full);
    }
    return found;
  };

  const allBuilt = findAssets(outDir);
  const jsFiles = allBuilt.filter((f) => f.endsWith('.js'));
  const cssFiles = allBuilt.filter((f) => f.endsWith('.css'));

  if (jsFiles.length !== 1) {
    throw new Error(`Expected 1 JS bundle in dist-standalone, found ${jsFiles.length}: ${jsFiles.join(', ')}`);
  }

  const jsCode = fs.readFileSync(jsFiles[0], 'utf8').replace(/<\/script/gi, '<\\/script');
  const cssCode = cssFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/<\/style/gi, '<\\/style');

  // Inline all public/assets/aistudio images as base64 data URIs
  console.log('2) Embedding public/assets/aistudio images as base64 data URIs...');
  const aistudioDir = path.join(rootDir, 'public', 'assets', 'aistudio');
  const standaloneAssets = {};
  if (fs.existsSync(aistudioDir)) {
    for (const file of fs.readdirSync(aistudioDir)) {
      const full = path.join(aistudioDir, file);
      if (!fs.statSync(full).isFile()) continue;
      const ext = path.extname(file).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : (ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'application/octet-stream');
      const b64 = fs.readFileSync(full).toString('base64');
      standaloneAssets[`assets/aistudio/${file}`] = `data:${mime};base64,${b64}`;
    }
  }
  console.log(`   Embedded ${Object.keys(standaloneAssets).length} image assets.`);

  // Assemble single standalone HTML (zero external links, classic inline script after #root)
  const html = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SmartHelmet CAD — 오프라인 실행본 (모듈형 스마트 안전모 3D/2D 스튜디오)</title>
    <style>
      body {
        font-family: "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", system-ui, -apple-system, sans-serif;
      }
      ${cssCode}
    </style>
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased selection:bg-blue-600 selection:text-white">
    <div id="root"></div>
    <script>
      window.__STANDALONE_ASSETS__ = ${JSON.stringify(standaloneAssets)};
    </script>
    <script>
      ${jsCode}
    </script>
  </body>
</html>
`;

  fs.writeFileSync(targetHtml, html, 'utf8');
  fs.copyFileSync(targetHtml, parentCopyHtml);
  fs.rmSync(outDir, { recursive: true, force: true });

  const sizeMb = (fs.statSync(targetHtml).size / (1024 * 1024)).toFixed(2);
  console.log(`3) Wrote standalone HTML: ${targetHtml} (${sizeMb} MB)`);
  console.log(`   Copied convenience launcher: ${parentCopyHtml}`);
}

buildStandalone().catch((err) => {
  console.error('Standalone build failed:', err);
  process.exit(1);
});
