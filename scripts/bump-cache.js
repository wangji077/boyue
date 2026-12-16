const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const version = process.argv[2] || String(Date.now());

fs.readdirSync(root)
  .filter(function (file) { return file.endsWith('.html'); })
  .forEach(function (file) {
    const filePath = path.join(root, file);
    const before = fs.readFileSync(filePath, 'utf8');
    const after = before
      .replace(/projects-data\.js(\?v=\d+)?/g, 'projects-data.js?v=' + version)
      .replace(/catalog-data\.js(\?v=\d+)?/g, 'catalog-data.js?v=' + version);
    if (after !== before) {
      fs.writeFileSync(filePath, after, 'utf8');
      console.log('bumped', file, 'to', version);
    }
  });
