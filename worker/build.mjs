// Produce a single Worker ES module for the dashboard editor. No deployment, secrets or network.
import { readFileSync } from "node:fs";
const router = readFileSync(new URL("./router.mjs", import.meta.url), "utf8").replace(/^export (function |async function )/gm, "$1");
const extension = readFileSync(new URL("./rr41.mjs", import.meta.url), "utf8").replace(/^import .*;\r?\n/gm,"").replace(/^export (function |async function )/gm,"$1");
const worker = readFileSync(new URL("./worker.mjs", import.meta.url), "utf8")
  .replace(/^import .*;\r?\n/gm, "")
  .replace(/^export (function |async function )/gm, "$1");
process.stdout.write(router+"\n"+extension+"\n"+worker);
