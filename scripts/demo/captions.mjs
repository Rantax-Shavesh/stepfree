import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "..", "..");
const outDir = join(project, "demo-out");

const segments = JSON.parse(readFileSync(join(here, "segments.json"), "utf8"));
const durations = JSON.parse(readFileSync(join(outDir, "audio", "durations.json"), "utf8"));
const marks = JSON.parse(readFileSync(join(outDir, "marks.json"), "utf8"));
const textById = new Map(segments.map((segment) => [segment.id, segment.text]));

const MAX_CHARS = 78;

function splitText(text) {
  const sentences = text
    .match(/[^.!?]+[.!?]?/g)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const chunks = [];
  for (const sentence of sentences) {
    if (sentence.length <= MAX_CHARS) {
      chunks.push(sentence);
      continue;
    }
    let current = "";
    for (const part of sentence.split(/(?<=[,;:])\s+/)) {
      if (current && `${current} ${part}`.trim().length > MAX_CHARS) {
        chunks.push(current.trim());
        current = part;
      } else {
        current = `${current} ${part}`;
      }
    }
    if (current.trim()) chunks.push(current.trim());
  }
  return chunks;
}

function stamp(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rest = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rest).padStart(3, "0")}`;
}

const trimStart = marks[0].t;
const entries = [];

for (const mark of marks) {
  const text = textById.get(mark.id) ?? "";
  const chunks = splitText(text);
  if (chunks.length === 0) continue;
  const start = mark.t - trimStart;
  const duration = durations[mark.id] ?? 5;
  const totalChars = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  let cursor = start;
  for (const chunk of chunks) {
    const share = (chunk.length / totalChars) * duration;
    entries.push({ start: cursor, end: cursor + share, text: chunk });
    cursor += share;
  }
}

const srt = entries
  .map((entry, index) => `${index + 1}\n${stamp(entry.start)} --> ${stamp(entry.end)}\n${entry.text}\n`)
  .join("\n");

writeFileSync(join(outDir, "captions.srt"), srt, "utf8");
writeFileSync(join(project, "demo.srt"), srt, "utf8");
console.log(`wrote ${entries.length} captions`);
