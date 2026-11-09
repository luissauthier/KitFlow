import fs from 'node:fs';
import path from 'node:path';
import { FILES_DIR } from '../db.js';

export function fileStoragePath(id: string, nome: string): string {
  const safe = [...nome]
    .map((char) => {
      const code = char.charCodeAt(0);
      const isInvalidFileChar = /[<>:"/\\|?*]/.test(char);
      const isControlChar = code < 32 || code === 127;
      return isInvalidFileChar || isControlChar ? '_' : char;
    })
    .join('');
  return path.join(FILES_DIR, `${id}-${safe}`);
}

export function writeFileBytes(id: string, nome: string, bytes: Buffer): string {
  const full = fileStoragePath(id, nome);
  fs.writeFileSync(full, bytes);
  return full;
}

export function readFileBytes(storagePath: string): Buffer {
  return fs.readFileSync(storagePath);
}

export function removeFileIfExists(storagePath: string): void {
  try {
    if (storagePath && fs.existsSync(storagePath)) fs.unlinkSync(storagePath);
  } catch {
    // ignore
  }
}

export function clearFilesDir(): void {
  if (!fs.existsSync(FILES_DIR)) {
    fs.mkdirSync(FILES_DIR, { recursive: true });
    return;
  }
  for (const entry of fs.readdirSync(FILES_DIR)) {
    fs.rmSync(path.join(FILES_DIR, entry), { force: true, recursive: true });
  }
}
