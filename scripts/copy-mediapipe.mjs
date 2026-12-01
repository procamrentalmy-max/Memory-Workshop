// Copies MediaPipe's WebAssembly files (from the npm package) into public/, so the sticker maker loads them
// from this site. Runs before `next build` and `next dev`. The models are in public/models (committed).
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const from = join(process.cwd(), "node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join(process.cwd(), "public", "mediapipe");
mkdirSync(to, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) copyFileSync(join(from, f), join(to, f));
console.log("MediaPipe files copied to public/mediapipe");
