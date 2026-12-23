import { createServer, isIPv6 } from 'node:net';
import { readFile } from 'node:fs/promises';

// Check before starting --watch so repeated launches don't leave idle watchers.
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const address = host === '0.0.0.0' ? '127.0.0.1' : host === '::' ? '::1' : host;
const url = `http://${isIPv6(address) ? '[' + address + ']' : address}:${port}`;

async function isLumi() {
  try {
    const response = await fetch(url + '/version.json', {
      signal: AbortSignal.timeout(2000), redirect: 'error'
    });
    if (!response.ok) return false;
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 8192) return false;
      chunks.push(chunk);
    }
    const remote = JSON.parse(Buffer.concat(chunks).toString());
    const local = JSON.parse(await readFile(new URL('./public/version.json', import.meta.url), 'utf8'));
    return Boolean(local.version && remote.version === local.version && remote.note === local.note);
  } catch {
    return false;
  }
}

try {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen({ host, port, exclusive: true }, () => probe.close(resolve));
  });
} catch (error) {
  if (error.code === 'EADDRINUSE' && await isLumi()) {
    console.log(`Lumi đang chạy tại ${url}. Bạn có thể mở ngay trong trình duyệt.`);
    process.exitCode = 10;
  } else {
    console.error(error.code === 'EADDRINUSE'
      ? `Cổng ${port} đang được sử dụng. Chưa xác nhận được Lumi tại ${url}. Hãy thử lại sau vài giây hoặc kiểm tra ứng dụng đang giữ cổng.`
      : `Không thể mở ${url} (${error.code}). Hãy kiểm tra HOST và PORT.`);
    process.exitCode = 1;
  }
}
