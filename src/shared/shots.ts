import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const folder = path.resolve('public/shots');
const fileName = /^(?<name>.+)-(?<width>\d+)\.(?<format>avif|webp|jpg|png)$/;

export type ShotFormat = 'avif' | 'webp' | 'jpg' | 'png';

export interface ShotFile {
  src: string;
  width: number;
  format: ShotFormat;
}

export interface Shot {
  files: ShotFile[];
  width: number;
  height: number;
}

/** Finds every size and format of `public/shots/<name>-<width>.<ext>`. */
export async function findShot(name: string): Promise<Shot | undefined> {
  const files = (await readdir(folder).catch(() => []))
    .flatMap((file): ShotFile[] => {
      const match = fileName.exec(file)?.groups;
      if (match?.name !== name) return [];
      return [{ src: `/shots/${file}`, width: Number(match.width), format: match.format as ShotFormat }];
    })
    .sort((a, b) => a.width - b.width);

  const largest = files.at(-1);
  if (!largest) return undefined;

  // Read by Node, because sharp keeps a file open that it reads itself, and then nobody can replace the picture.
  const { width, height } = await sharp(await readFile(path.join(folder, path.basename(largest.src)))).metadata();
  return { files, width, height };
}

export const srcset = (files: ShotFile[]) => files.map(({ src, width }) => `${src} ${width}w`).join(', ');

export const mimeType = (format: ShotFormat) => `image/${format === 'jpg' ? 'jpeg' : format}`;
