import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from './response.js';

export function getPosterStorageDir() {
  const custom = process.env.POSTER_STORAGE_DIR;
  if (custom) {
    return path.isAbsolute(custom) ? custom : path.resolve(process.cwd(), custom);
  }
  return env.POSTER_STORAGE_DIR_RESOLVED;
}

export function ensurePosterStorageDir() {
  const dir = getPosterStorageDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function savePosterBuffer(filename, buffer) {
  const safeName = path.basename(filename);
  if (!safeName || safeName !== filename || safeName.includes('..')) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid poster filename');
  }
  const dir = ensurePosterStorageDir();
  const fullPath = path.join(dir, safeName);
  fs.writeFileSync(fullPath, buffer);
  return safeName;
}

export function resolvePosterPath(relativeFileName) {
  const dir = path.resolve(getPosterStorageDir());
  const candidate = path.resolve(dir, path.basename(relativeFileName));
  if (!candidate.startsWith(dir + path.sep) && candidate !== dir) {
    throw new AppError(403, 'FORBIDDEN_FILE_ACCESS', 'Invalid file path');
  }
  return candidate;
}

export function posterFileExists(relativeFileName) {
  try {
    const fullPath = resolvePosterPath(relativeFileName);
    return fs.existsSync(fullPath);
  } catch {
    return false;
  }
}

export function deletePosterFile(relativeFileName) {
  try {
    const fullPath = resolvePosterPath(relativeFileName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Ignore cleanup errors for missing files
  }
}

export function buildDownloadFilename(title, id, ext = 'png') {
  const slug = String(title || 'poster')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'poster'}-${id}.${ext}`;
}
