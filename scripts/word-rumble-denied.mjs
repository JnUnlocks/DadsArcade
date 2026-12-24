#!/usr/bin/env node
/**
 * Writes src/games/wordrumble/denied.ts from Word Voltage's list of words the
 * arcade won't accept, plus word-rumble-deny.txt. Only hashes
 * go into the app, so the list itself never ships to a child's phone.
 */
import { readFileSync, writeFileSync } from "node:fs";

const hash = (word) => {
  let value = 0x811c9dc5;
  for (let i = 0; i < word.length; i += 1) value = Math.imul(value ^ word.charCodeAt(i), 0x01000193);
  return value >>> 0;
};
const text = ["./word-voltage/data/bonus-deny.txt", "./word-rumble-deny.txt"]
  .map((path) => readFileSync(new URL(path, import.meta.url), "utf8"))
  .join("\n");
const words = text.split(/\r?\n/).filter((line) => !line.startsWith("#")).flatMap((line) => line.split(/\s+/)).filter(Boolean);
const hashes = [...new Set(words.map(hash))].sort((a, b) => a - b);
writeFileSync(
  new URL("../src/games/wordrumble/denied.ts", import.meta.url),
  `/** Made by scripts/word-rumble-denied.mjs. Words Word Rumble leaves out, as hashes (rules.ts). */\nexport const DENIED: readonly number[] = [\n${hashes.map((h, i) => (i % 10 === 0 ? "  " : "") + h + "," + (i % 10 === 9 ? "\n" : " ")).join("").trimEnd()}\n];\n`,
);
console.log(`${hashes.length} words left out`);
