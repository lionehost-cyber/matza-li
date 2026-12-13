import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { extname } from "node:path";

const web = new URL("../web/", import.meta.url);
const output = new URL("../dist/server/", import.meta.url);
const types = new Map([
  [".html","text/html; charset=utf-8"], [".js","text/javascript; charset=utf-8"],
  [".css","text/css; charset=utf-8"], [".png","image/png"],
  [".webmanifest","application/manifest+json"], [".gz","application/octet-stream"],
  [".txt","text/plain; charset=utf-8"], [".json","application/json; charset=utf-8"]
]);
const assets = {};
for (const name of (await readdir(web)).sort()) {
  const type = types.get(extname(name));
  if (!type) continue;
  const file = await readFile(new URL(name, web));
  const compressed = gzipSync(file, {level: 9});
  const gzip = compressed.length < file.length;
  assets["/" + name] = {type, gzip, data: (gzip ? compressed : file).toString("base64")};
}
const worker = await readFile(new URL("./index.mjs", import.meta.url), "utf8");
const categories = await readFile(new URL("visual-categories.js", web), "utf8");
const productLanguage = await readFile(new URL("./product-language.mjs", import.meta.url), "utf8");
const barcodeFormat = await readFile(new URL("barcode-format.js", web), "utf8");
await mkdir(output, {recursive: true});
await writeFile(new URL("index.js", output), `const assets = ${JSON.stringify(assets)};\n${categories}\n${productLanguage}\n${barcodeFormat}\n${worker}`);
