// Собирает игру в один самодостаточный файл dist/index.html
import { build } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), css = readFileSync('src/style.css', 'utf8');
mkdirSync('dist', { recursive: true }); const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync('dist/index.html', html); console.log('dist/index.html', (html.length / 1024 | 0) + ' КБ');
