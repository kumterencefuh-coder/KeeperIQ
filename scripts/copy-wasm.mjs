// Copies the MediaPipe WASM runtime into public/ so the app does not depend on a CDN at runtime.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const dest = join(root, 'public', 'mediapipe')
if (existsSync(src)) {
  mkdirSync(dest, { recursive: true })
  cpSync(src, dest, { recursive: true })
  console.log('[keeperiq] MediaPipe WASM copied to public/mediapipe')
} else {
  console.warn('[keeperiq] MediaPipe WASM not found; the app will fall back to the CDN')
}
