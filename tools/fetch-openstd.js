const https = require('https');
const url = 'https://openstd.samr.gov.cn/bzgk/gb/std_list?p.p1=0&p.p90=circulation_date&p.p91=desc&p.p2=GB%2FT%2040665.4-2021';
https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, r => {
  let d = '';
  r.on('data', c => d += c);
  r.on('end', () => {
    console.log('status', r.statusCode, 'len', d.length);
    const i = d.indexOf('40665');
    console.log(d.slice(Math.max(0, i - 2000), i + 1200));
  });
}).on('error', e => console.log('ERR', e.message));