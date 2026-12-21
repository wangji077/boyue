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
      .replace(/catalog-data\.js(\?v=\d+)?/g, 'catalog-data.js?v=' + version)
      /* 只替换 script 标签 src 中的引用，避免误改注释文字 */
      .replace(/(src="[^"]*hero-data\.js)(\?v=\d+)?(")/g, '$1?v=' + version + '$3')
      .replace(/(src="[^"]*main\.js)(\?v=\d+)?(")/g, '$1?v=' + version + '$3');
    if (after !== before) {
      fs.writeFileSync(filePath, after, 'utf8');
      console.log('bumped', file, 'to', version);
    }
  });
