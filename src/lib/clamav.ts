import { Socket } from 'node:net';

/**
 * Scan bytes with clamd's INSTREAM command (NFR-SEC-006). Resolves 'clean' or the virus name.
 * Protocol: "zINSTREAM\0", then chunks of <uint32 length><data>, then a zero-length chunk.
 */
export function clamScan(
  bytes: Uint8Array,
  host: string,
  port: number,
  timeoutMs = 20_000,
): Promise<'clean' | string> {
  return new Promise((resolve, reject) => {
    const sock = new Socket();
    let reply = '';
    sock.setTimeout(timeoutMs, () => sock.destroy(new Error('ClamAV timed out')));
    sock.on('error', reject);
    sock.on('data', (d) => (reply += d.toString()));
    sock.on('close', () => {
      const r = reply.replace(/\0/g, '').trim(); // "stream: OK" or "stream: Eicar-Signature FOUND"
      if (r.endsWith('OK')) resolve('clean');
      else if (r.endsWith('FOUND')) resolve(r.replace(/^stream:\s*/, '').replace(/\s*FOUND$/, ''));
      else reject(new Error(`ClamAV: ${r || 'no reply'}`));
    });
    sock.connect(port, host, () => {
      sock.write('zINSTREAM\0');
      for (let i = 0; i < bytes.length; i += 64 * 1024) {
        const chunk = bytes.subarray(i, i + 64 * 1024);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length);
        sock.write(len);
        sock.write(chunk);
      }
      sock.write(Buffer.alloc(4));
    });
  });
}
