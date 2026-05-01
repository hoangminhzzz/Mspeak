import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function ensureTempDir() {
  const dir = path.join(os.tmpdir(), "english-pronunciation-app");
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function writeFileToTemp(buffer: Buffer, extension: string) {
  const dir = await ensureTempDir();
  const base = `audio-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const safeExt = extension.startsWith(".") ? extension : `.${extension}`;
  const filePath = path.join(dir, `${base}${safeExt}`);
  await fs.writeFile(filePath, buffer);
  return filePath;
}

export async function convertToWav(inputPath: string) {
  const outputPath = inputPath.replace(/\.[^/.]+$/, "") + ".wav";

  await execFileAsync("ffmpeg", [
    "-y",
    "-i",
    inputPath,
    "-ac",
    "1",
    "-ar",
    "16000",
    "-f",
    "wav",
    outputPath
  ]);

  return outputPath;
}

export async function cleanupFiles(paths: string[]) {
  await Promise.all(
    paths.map(async (filePath) => {
      if (!filePath) return;
      try {
        await fs.unlink(filePath);
      } catch {
        // ignore cleanup failures
      }
    })
  );
}

export function guessExtensionFromMimeType(mimeType?: string) {
  switch (mimeType) {
    case "audio/webm":
    case "video/webm":
      return ".webm";
    case "audio/ogg":
      return ".ogg";
    case "audio/wav":
    case "audio/x-wav":
      return ".wav";
    case "audio/mp4":
      return ".m4a";
    default:
      return ".webm";
  }
}
