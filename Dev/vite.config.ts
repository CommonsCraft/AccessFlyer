// @module: accessflyer.build.viteConfig
// @purpose: Vite bundler configuration emitting hashed assets and separate pdf-lib chunk.
// @depends-on: vite
// @exports: default

import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].min.js",
        chunkFileNames: "assets/[name]-[hash].min.js",
        assetFileNames: "assets/[name]-[hash].[ext]",
        manualChunks: {
          "pdf-lib": ["pdf-lib"]
        }
      }
    }
  }
});
