import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// extern-wasm: onnxruntime loads its .wasm from CDN (wasmPaths in
// browserDetection.js) instead of bundling a 23MB wasm into dist.
export default defineConfig({
  plugins: [react()],
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm"] },
});
