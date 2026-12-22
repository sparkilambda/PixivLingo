import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const sizes = [16, 32, 48, 128] as const;
const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16),
    height: view.getUint32(20),
  };
}

describe('extension icons', () => {
  it.each(sizes)('%s.png matches its file name', async (size) => {
    const file = path.resolve(
      import.meta.dirname,
      `../../public/icon/${size}.png`,
    );
    const bytes = await readFile(file);

    expect([...bytes.subarray(0, 8)]).toEqual(pngSignature);
    expect(pngSize(bytes)).toEqual({ width: size, height: size });
  });
});
