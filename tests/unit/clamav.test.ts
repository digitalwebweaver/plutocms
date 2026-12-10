import { createServer, type AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { clamScan } from '../../src/lib/clamav';

/** A fake clamd: reads the INSTREAM chunks and answers like the real daemon. */
function fakeClamd(answer: (body: Buffer) => string) {
  const server = createServer((sock) => {
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, Buffer.from(d)]);
      if (!buf.subarray(0, 10).toString().startsWith('zINSTREAM\0')) return;
      let i = 10;
      const parts: Buffer[] = [];
      while (i + 4 <= buf.length) {
        const n = buf.readUInt32BE(i);
        if (n === 0) {
          sock.end(`${answer(Buffer.concat(parts))}\0`);
          return;
        }
        if (i + 4 + n > buf.length) return;
        parts.push(buf.subarray(i + 4, i + 4 + n));
        i += 4 + n;
      }
    });
  });
  return new Promise<{ port: number; close: () => void }>((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({ port: (server.address() as AddressInfo).port, close: () => server.close() }),
    ),
  );
}

describe('clamScan', () => {
  it('clean file → "clean"; EICAR → virus name; streams large files in chunks', async () => {
    const clamd = await fakeClamd((b) =>
      b.includes('EICAR') ? 'stream: Eicar-Signature FOUND' : 'stream: OK',
    );
    try {
      expect(await clamScan(new Uint8Array(200_000), '127.0.0.1', clamd.port)).toBe('clean');
      expect(
        await clamScan(
          new TextEncoder().encode('X5O!P%@AP EICAR-STANDARD-ANTIVIRUS-TEST-FILE'),
          '127.0.0.1',
          clamd.port,
        ),
      ).toBe('Eicar-Signature');
    } finally {
      clamd.close();
    }
  });

  it('scanner down → error (the upload is refused, never stored unscanned)', async () => {
    await expect(clamScan(new Uint8Array(10), '127.0.0.1', 1)).rejects.toThrow();
  });
});
