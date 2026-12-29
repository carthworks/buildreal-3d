// Copies the pdf.js worker and Three.js Draco decoder into /public so the browser can load them offline.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
try {
  const pkgDir = path.dirname(require.resolve("pdfjs-dist/package.json"));
  const src = path.join(pkgDir, "build", "pdf.worker.min.mjs");
  const destDir = path.join(process.cwd(), "public");
  if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true });
  copyFileSync(src, path.join(destDir, "pdf.worker.min.mjs"));
  console.log("[copy-pdf-worker] public/pdf.worker.min.mjs updated");
} catch (err) {
  console.warn("[copy-pdf-worker] skipped:", err instanceof Error ? err.message : err);
}

try {
  const dracoSrcDir = path.join(
    process.cwd(),
    "node_modules",
    "three",
    "examples",
    "jsm",
    "libs",
    "draco",
    "gltf"
  );
  const dracoDestDir = path.join(process.cwd(), "public", "draco");
  if (!existsSync(dracoSrcDir)) {
    throw new Error(`Missing ${dracoSrcDir}`);
  }
  if (!existsSync(dracoDestDir)) mkdirSync(dracoDestDir, { recursive: true });
  for (const file of ["draco_decoder.wasm", "draco_wasm_wrapper.js", "draco_decoder.js"]) {
    const src = path.join(dracoSrcDir, file);
    if (existsSync(src)) copyFileSync(src, path.join(dracoDestDir, file));
  }
  console.log("[copy-draco] public/draco/ updated");
} catch (err) {
  console.warn("[copy-draco] skipped:", err instanceof Error ? err.message : err);
}
