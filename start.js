// Spouštěč: stáhne kód TrackerCrackeru z GitHubu (Majmi-cz/cirkus) a spustí server.js.
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";
const REF = process.env.CIRKUS_REF || "bdafe8f";
const URL_ = `https://codeload.github.com/Majmi-cz/cirkus/tar.gz/${REF}`;
const SKIP = new Set(["package.json", "package-lock.json", "start.js"]);
async function get() {
  for (let i = 0; i < 5; i++) {
    try { const r = await fetch(URL_); if (r.ok) return Buffer.from(await r.arrayBuffer()); console.error("GitHub", r.status); }
    catch (e) { console.error("GitHub", e.message); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  throw new Error("Kód z GitHubu se nepodařilo stáhnout (je repo cirkus veřejné?)");
}
const tar = zlib.gunzipSync(await get());
let n = 0;
for (let o = 0; o + 512 <= tar.length;) {
  const h = tar.subarray(o, o + 512);
  if (h.every(b => b === 0)) break;
  const str = (a, b) => h.subarray(a, b).toString("utf8").replace(/\0.*$/s, "");
  const name = (str(345, 500) ? str(345, 500) + "/" : "") + str(0, 100);
  const size = parseInt(str(124, 136).trim() || "0", 8), type = String.fromCharCode(h[156] || 48);
  const body = tar.subarray(o + 512, o + 512 + size);
  o += 512 + Math.ceil(size / 512) * 512;
  if (type !== "0" && type !== "\0") continue;
  const rel = name.split("/").slice(1).join("/");
  if (!rel || SKIP.has(rel) || rel.includes("..")) continue;
  fs.mkdirSync(path.dirname(rel) || ".", { recursive: true });
  fs.writeFileSync(rel, body); n++;
}
console.log(`Stáhnuto z GitHubu (${REF}): ${n} souborů`);
await import("./server.js");
