import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "..", "..");
const outDir = join(project, "demo-out");
const durations = JSON.parse(readFileSync(join(outDir, "audio", "durations.json"), "utf8"));
const marks = JSON.parse(readFileSync(join(outDir, "marks.json"), "utf8"));

const trimStart = marks[0].t;
const inputs = [];
const filters = [];

marks.forEach((mark, index) => {
  const delay = Math.max(0, Math.round((mark.t - trimStart) * 1000));
  inputs.push("-i", join(outDir, "audio", `${mark.id}.mp3`));
  filters.push(`[${index}:a]adelay=${delay}|${delay}[a${index}]`);
});

const mix = marks.map((_, index) => `[a${index}]`).join("");
const filter = [
  ...filters,
  `${mix}amix=inputs=${marks.length}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,apad=pad_dur=1.5[aout]`,
].join(";");

const voicePath = join(outDir, "voice.wav");
execFileSync(
  "ffmpeg",
  ["-y", ...inputs, "-filter_complex", filter, "-map", "[aout]", "-ac", "2", voicePath],
  { stdio: "inherit" },
);

const videoDir = join(outDir, "video");
const videoFile = readdirSync(videoDir)
  .filter((file) => file.endsWith(".webm"))
  .map((file) => join(videoDir, file))
  .sort()
  .pop();
if (!videoFile) throw new Error("No recorded video found");

const output = join(project, "demo.mp4");
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-ss",
    trimStart.toFixed(3),
    "-i",
    videoFile,
    "-i",
    voicePath,
    "-vf",
    "fade=t=in:st=0:d=0.4,subtitles=captions.srt:force_style='FontName=Segoe UI,FontSize=10,BorderStyle=1,Outline=2,Shadow=0,OutlineColour=&H66000000&,PrimaryColour=&HFFFFFF&,MarginV=12,MarginL=40,MarginR=40'",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-shortest",
    "-movflags",
    "+faststart",
    output,
  ],
  { stdio: "inherit", cwd: outDir },
);

console.log("wrote", output);
