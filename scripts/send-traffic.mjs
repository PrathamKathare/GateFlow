// Sends real requests to your own gateway, so the analytics page has something to show.
// Usage: node scripts/send-traffic.mjs <gateway URL> [api key] [seconds]
const [url, key, seconds = '60'] = process.argv.slice(2);
if (!url) {
  console.error('Usage: node scripts/send-traffic.mjs <gateway URL> [api key] [seconds]');
  process.exit(1);
}

const totals = {};
const end = Date.now() + Number(seconds) * 1000;
const paths = ['/products', '/products', '/echo/orders/1', '/slow?ms=200', '/status/500'];

while (Date.now() < end) {
  const path = paths[Math.floor(Math.random() * paths.length)];
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}${path}`, {
      headers: key ? { 'x-api-key': key } : {},
    });
    await res.arrayBuffer();
    totals[res.status] = (totals[res.status] ?? 0) + 1;
  } catch {
    totals.failed = (totals.failed ?? 0) + 1;
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
}
console.log(totals);
