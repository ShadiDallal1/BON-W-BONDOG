import QRCode from 'qrcode';

export function publicWebsite(configured) {
  try {
    const url = new URL(configured);
    const host = url.hostname;
    const dnsName = /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(host);
    if (url.protocol === 'https:' && dnsName && !/\.(?:localhost|local|internal|test|invalid|example)$/i.test(host) &&
        !url.username && !url.password && !url.port && url.pathname === '/' && !url.search && !url.hash) return url.href;
  } catch {
    return null;
  }
  return null;
}

export function installSharing(app,origin) {
  const url = publicWebsite(origin);
  const options = {margin:4,errorCorrectionLevel:'M'};
  app.get('/healthz',(req,res) => res.json({ok:true}));
  app.get('/api/share',(req,res) => res.json({url}));
  app.get('/api/share/qr/:format',async (req,res) => {
    const format = req.params.format;
    if (!url || !['png','svg'].includes(format)) return res.sendStatus(404);
    if (req.query.download === '1') res.attachment('bon-w-bondog-website.'+format);
    if (format === 'svg') return res.type('svg').send(await QRCode.toString(url,{...options,type:'svg'}));
    res.type('png').send(await QRCode.toBuffer(url,{...options,scale:32}));
  });
}
