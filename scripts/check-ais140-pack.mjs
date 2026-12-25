import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { AIS140_DELIVERABLE_SOURCES } from "../src/lib/ais140-deliverable-coverage.ts";

const manifest = readFileSync("docs/AIS140_REFERENCE_PACK_INVENTORY.md", "utf8");
const dir = process.argv[2];
if (!dir) throw Error("Supply the local TCU-03 reference directory");
const entries = [...manifest.matchAll(/^\| `([^`]+)` \| `([a-f0-9]{64})`/gim)];
const review = [];
let deckHash="", imageHash="";
let ecnHash = "";
let lessonsHash = "";
for (const { id, sourceFile } of AIS140_DELIVERABLE_SOURCES) {
  const matches = entries.filter(([,name]) => name === sourceFile);
  if (matches.length !== 1) throw Error("Missing or ambiguous inventory entry for " + id);
  const bytes = readFileSync(join(dir, sourceFile));
  const observed=createHash("sha256").update(bytes).digest("hex");
  if (id==="technical-specs") deckHash=observed;
  if (id==="panic-image") imageHash=observed;
  if (id==="ecn") ecnHash=observed;
  if (id==="lessons-learned") lessonsHash=observed;
  if (observed !== matches[0][2].toLowerCase()) review.push(id);
}
const snapshot = { checked: new Date().toISOString().slice(0,10), review, lessonsHash, ecnHash, deckHash, imageHash };
writeFileSync("src/lib/ais140-source-check.json", JSON.stringify(snapshot,null,2)+"\n");
console.log(snapshot);
