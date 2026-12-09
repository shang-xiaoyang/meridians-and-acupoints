const https = require('https');

function get(url) {
  return new Promise((resolve) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': '*/*' } }, r => {
      let d = '';
      r.on('data', c => d += c);
      r.on('end', () => resolve({ status: r.statusCode, body: d, headers: r.headers }));
    }).on('error', e => resolve({ status: 0, body: 'ERR ' + e.message }));
  });
}

(async () => {
  for (const url of [
    'https://std.samr.gov.cn/gb/search/gbQueryPage?searchText=40665.4',
    'https://std.samr.gov.cn/gb/search/gbQueryPage?searchText=%E4%B8%AD%E5%8C%BB%E5%9B%9B%E8%AF%8A%E6%93%8D%E4%BD%9C%E8%A7%84%E8%8C%83',
    'https://std.samr.gov.cn/'
  ]) {
    const r = await get(url);
    console.log('\nURL', url, 'status', r.status, 'len', (r.body || '').length);
    console.log((r.body || '').slice(0, 600).replace(/\s+/g, ' '));
  }
})();