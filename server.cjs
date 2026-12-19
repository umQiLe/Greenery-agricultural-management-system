// Loopback listener. Only the allowlisted public files can be served.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const types = {
  html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript',
  json:'application/json', jpeg:'image/jpeg', jpg:'image/jpeg', png:'image/png', svg:'image/svg+xml'
};
const pages = [
  'index','homepage','loggedInHomepage','farmhub','hubdetail','Community','settings','pricing',
  'support','learning/learning','learning/course1','signUp','login','workspace'
];
const assets = new Set([
  ...pages.map(name => name + '.html'),
  ...['app','homepage','loggedInHomepage','farmhub','hubdetail','community','pricing',
      'settings','support','learning/learning','learning/course1'].map(name => name + '.css'),
  ...['app','farm','discussion','detail_script','search','learning/script','preferences'].map(name => name + '.js'),
  'data.json','discussion.json','workspace.js','workspace.css','subscriptions.js',
  ...['crops','pest_management','sustainable_agriculture','precision_agriculture','efficient_crop',
      'crop_sensor'].map(name => 'learning/images/' + name + '.jpg'),
  ...['favicon.svg','okra.jpg','radish.jpg','spinach.jpg','cabbage.jpg','carrot.jpg','corn.jpg',
      'brocolli.jpg','ginger.jpeg','post1.png','image2.jpeg','image3.jpg','image4.jpeg','image5.png',
      'news1.jpg','news2.jpeg','news3.jpeg','adele-payman-2oYMwuFgnTg-unsplash.jpg',
      'wilsan-u-BCATbA86WAw-unsplash.jpg','daniel-fazio-oK9EKfqv8HE-unsplash.jpg',
      'roman-synkevych-fjj7lVpCxRE-unsplash.jpg','nandhu-kumar-5NGTf4oD8RA-unsplash.jpg']
    .map(name => 'images/' + name)
]);

function preview(api) {
  return http.createServer((req, res) => {
    if (api && req.url.startsWith('/api/')) return api.handle(req,res);
    let asset = req.url.split('?')[0].slice(1) || 'homepage.html';
    if (asset === 'favicon.ico') asset = 'images/favicon.svg';
    if (!assets.has(asset) || !['GET','HEAD'].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(__dirname, asset), (error, bytes) => {
      if (error) return res.writeHead(404).end();
      if (api && asset.endsWith('.html')) {
        bytes = bytes.toString('utf8').replace('<head>','<head><meta name="greenery-api" content="enabled">');
      }
      res.writeHead(200, {
        'Cache-Control':'no-store',
        'Content-Type':types[path.extname(asset).slice(1)],
        'X-Content-Type-Options':'nosniff',
        'Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
      });
      res.end(bytes);
    });
  });
}

module.exports = {preview, pages, assets};
if (require.main === module) {
  const demo = process.argv.includes('--demo');
  const port = Number(process.argv[2] === '--demo' ? process.argv[3] || 4173 : process.argv[2] || 4173);
  let api;
  if (!demo) {
    const dir = path.resolve(process.env.GREENERY_DATA_DIR || path.join(require('node:os').homedir(), '.greenery-data'));
    if (dir === __dirname || dir.startsWith(__dirname+path.sep)) throw new Error('Choose a data folder outside the project.');
    fs.mkdirSync(dir,{mode:0o700,recursive:true});
    process.umask(0o077);
    const origin = process.env.GREENERY_ORIGIN;
    const billing = process.env.GREENERY_BILLING === 'stripe' ? require('./billing.cjs').configuredBilling() : null;
    api = require('./service.cjs').service({database:path.join(dir,'greenery.sqlite'),origin,billing});
    if (process.argv[2] === 'grant-admin') {
      if (!process.argv[3]) throw new Error('Pass an existing username to grant-admin.');
      api.grantAdmin(process.argv[3]);
      api.close();
      console.log('Administrator role granted. Reload the account page.');
      return;
    }
  }
  const server = preview(api);
  server.on('close',() => api?.close());
  server.listen(port, '127.0.0.1', () =>
    console.log('Greenery listening at http://127.0.0.1:' + server.address().port + '/'));
}
