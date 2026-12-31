import init from "./stem-worker.js";
import wasm from "./stem-worker_bg.wasm?url";

await init({ module_or_path: wasm });
