/**
 * `npm run dev` for the frontend (DEVELOPMENT ONLY; `next build` and Docker never use this).
 *
 * Normally this just runs `next dev`. On Windows with Smart App Control, Windows blocks
 * Next's unsigned native compiler (@next/swc-win32-x64-msvc: "An Application Control policy
 * has blocked this file"), and Turbopack cannot run without it. In that case this falls back
 * to the official WebAssembly compiler with `next dev --webpack`, and sets BILLORA_DEV_WASM=1
 * so next.config.ts adds the Tailwind loader for webpack.
 *
 * One-time setup for the fallback (not saved to package.json / the lockfile):
 *   npm i --no-save @next/swc-wasm-nodejs@<installed next version>     (from the repo root)
 * Force the fallback anywhere: BILLORA_DEV_WASM=1 npm run dev
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);

/** True when Next's native compiler for this machine can be loaded. */
function nativeSwcLoads() {
  if (process.platform !== 'win32' || process.arch !== 'x64') return true; // only Windows is affected
  try {
    require('@next/swc-win32-x64-msvc');
    return true;
  } catch (err) {
    console.warn(`[dev] Next's native compiler is blocked: ${String(err.message).split('\n')[0]}`);
    return false;
  }
}

function run(nextArgs, extraEnv = {}) {
  const nextBin = require.resolve('next/dist/bin/next');
  const child = spawn(process.execPath, [nextBin, 'dev', ...nextArgs], {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
}

const forced = process.env.BILLORA_DEV_WASM === '1';

if (!forced && nativeSwcLoads()) {
  run(args);
} else {
  const nextVersion = require('next/package.json').version;
  let wasmDir;
  try {
    wasmDir = path.dirname(require.resolve('@next/swc-wasm-nodejs/wasm.js'));
  } catch {
    console.error(
      `\n[dev] The WebAssembly compiler is not installed. Run this once from the repo root:\n` +
        `      npm i --no-save @next/swc-wasm-nodejs@${nextVersion}\n` +
        `    (re-run it after every npm install / npm ci, which removes it)\n`,
    );
    process.exit(1);
  }
  const wasmVersion = require('@next/swc-wasm-nodejs/package.json').version;
  if (wasmVersion !== nextVersion) {
    console.warn(
      `[dev] @next/swc-wasm-nodejs ${wasmVersion} does not match next ${nextVersion}: ` +
        `npm i --no-save @next/swc-wasm-nodejs@${nextVersion}`,
    );
  }
  console.warn('[dev] Using the WebAssembly compiler with webpack (slower first compile).');
  // NEXT_TEST_WASM_DIR: Next's own switch for loading a WASM build from a folder.
  run(['--webpack', ...args], { NEXT_TEST_WASM_DIR: wasmDir, BILLORA_DEV_WASM: '1' });
}
