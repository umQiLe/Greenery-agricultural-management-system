// Loopback-only static preview. Serve only the public assets used by Greenery.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const types = {
  html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript',
  json:'application/json', jpeg:'image/jpeg', jpg:'image/jpeg', png:'image/png', svg:'image/svg+xml'
};
const pages = [
  'index','homepage','loggedInHomepage','farmhub','hubdetail','Community','settings','pricing',
  'support','learning/learning','learning/course1','signUp','login'
];
const assets = new Set([
  ...pages.map(name => name + '.html'),
  ...['app','homepage','loggedInHomepage','farmhub','hubdetail','community','pricing',
      'settings','support','learning/learning','learning/course1'].map(name => name + '.css'),
  ...['app','farm','discussion','detail_script','search','learning/script','preferences'].map(name => name + '.js'),
  'data.json','discussion.json',
  ...['crops','pest_management','sustainable_agriculture','precision_agriculture','efficient_crop',
      'crop_sensor'].map(name => 'learning/images/' + name + '.jpg'),
  ...['favicon.svg','okra.jpg','radish.jpg','spinach.jpg','cabbage.jpg','carrot.jpg','corn.jpg',
      'brocolli.jpg','ginger.jpeg','post1.png','image2.jpeg','image3.jpg','image4.jpeg','image5.png',
      'news1.jpg','news2.jpeg','news3.jpeg','adele-payman-2oYMwuFgnTg-unsplash.jpg',
      'wilsan-u-BCATbA86WAw-unsplash.jpg','daniel-fazio-oK9EKfqv8HE-unsplash.jpg',
      'roman-synkevych-fjj7lVpCxRE-unsplash.jpg','nandhu-kumar-5NGTf4oD8RA-unsplash.jpg']
    .map(name => 'images/' + name)
]);

function preview() {
  return http.createServer((req, res) => {
    let asset = req.url.split('?')[0].slice(1) || 'homepage.html';
    if (asset === 'favicon.ico') asset = 'images/favicon.svg';
    if (!assets.has(asset) || !['GET','HEAD'].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(__dirname, asset), (error, bytes) => {
      if (error) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type':types[path.extname(asset).slice(1)],
        'X-Content-Type-Options':'nosniff',
        'Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; connect-src 'self' https://geocoding-api.open-meteo.com https://api.open-meteo.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
      });
      res.end(bytes);
    });
  });
}

module.exports = {preview, pages, assets};
if (require.main === module) {
  const server = preview();
  server.listen(Number(process.argv[2] || 4173), '127.0.0.1', () =>
    console.log('Greenery preview at http://127.0.0.1:' + server.address().port + '/'));
}
