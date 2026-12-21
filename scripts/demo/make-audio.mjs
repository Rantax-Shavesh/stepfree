import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "..", "..");
const outDir = join(project, "demo-out", "audio");
mkdirSync(outDir, { recursive: true });

const segments = JSON.parse(readFileSync(join(here, "segments.json"), "utf8"));
const durations = {};

for (const segment of segments) {
  const textFile = join(outDir, `${segment.id}.txt`);
  const media = join(outDir, `${segment.id}.mp3`);
  writeFileSync(textFile, segment.text, "utf8");
  execFileSync(
    "edge-tts",
    ["--voice", "en-US-AndrewNeural", "--file", textFile, "--write-media", media],
    { stdio: "inherit", shell: true },
  );
  const probe = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      media,
    ],
    { encoding: "utf8", shell: true },
  );
  durations[segment.id] = Number(probe.trim());
  console.log(`${segment.id}: ${durations[segment.id].toFixed(2)}s`);
}

writeFileSync(join(outDir, "durations.json"), JSON.stringify(durations, null, 2));
const total = Object.values(durations).reduce((sum, value) => sum + value, 0);
console.log(`total narration: ${total.toFixed(1)}s`);
