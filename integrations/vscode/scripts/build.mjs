import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const distDir = path.join(root, 'dist');
const distTestDir = path.join(root, 'dist-test');
fs.mkdirSync(distDir, { recursive: true });
fs.mkdirSync(distTestDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(root, 'src/extension.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  external: ['vscode'],
  outfile: path.join(distDir, 'extension.js'),
  sourcemap: false,
  minify: false,
  logLevel: 'info',
});

const testableEntryPoints = [
  'src/api.ts',
  'src/auth.ts',
  'src/coordinates.ts',
  'src/live-view-controller.ts',
  'src/mcp-provider.ts',
  'src/settings.ts',
  'src/types.ts',
  'src/url.ts',
  'src/webview-html.ts',
].map((rel) => path.join(root, rel));

await esbuild.build({
  entryPoints: testableEntryPoints,
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  external: ['vscode'],
  outdir: distTestDir,
  sourcemap: false,
  minify: false,
  logLevel: 'warning',
});
