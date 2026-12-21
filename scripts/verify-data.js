const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

function loadProjects() {
  const src = fs.readFileSync(path.join(root, 'assets', 'js', 'projects-data.js'), 'utf8');
  return new Function(src + '\nreturn PROJECTS;')();
}

function loadCatalog() {
  const src = fs.readFileSync(path.join(root, 'assets', 'js', 'catalog-data.js'), 'utf8');
  const scope = { window: {} };
  new Function('window', src)(scope.window);
  return scope.window.CATALOG;
}

function loadHero() {
  const src = fs.readFileSync(path.join(root, 'assets', 'js', 'hero-data.js'), 'utf8');
  const scope = { window: {} };
  /* 运行时代码会访问 document.querySelector；校验时给一个最小桩即可 */
  const fakeDocument = { querySelector: function () { return null; } };
  new Function('window', 'document', src)(scope.window, fakeDocument);
  return { data: scope.window.HERO, source: src };
}

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(root, 'assets', 'data', name), 'utf8'));
}

function isDirectRef(ref) {
  if (typeof ref !== 'string') return false;
  const s = ref.trim();
  return /^(https?:)?\/\//i.test(s) || /^\/?assets\//i.test(s) || /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(s);
}

const projects = loadProjects();
const catalog = loadCatalog();
const projectFiles = fs.readdirSync(path.join(root, 'assets', 'data', 'projects'))
  .filter(function (file) { return file.endsWith('.json'); });
const projectData = {
  projects: projectFiles.map(function (file) {
    return JSON.parse(fs.readFileSync(path.join(root, 'assets', 'data', 'projects', file), 'utf8'));
  })
};
const materials = [readJson('materials.json')];
const cabinets = [
  readJson('cabinet.json'),
  readJson('fabric.json'),
  readJson('lighting.json')
];
const doors = [readJson('doors.json')];

const projectSource = fs.readFileSync(path.join(root, 'assets', 'js', 'projects-data.js'), 'utf8');
if (!/function renderCards/.test(projectSource)) throw new Error('renderCards missing from projects-data.js');
if (!/function renderProject/.test(projectSource)) throw new Error('renderProject missing from projects-data.js');

if (projects.length !== projectData.projects.length) throw new Error('projects count mismatch');
if (catalog.materials.length !== materials.length) throw new Error('materials count mismatch');
if (catalog.cabinets.length !== cabinets.length) throw new Error('cabinets count mismatch');
if (catalog.doors.length !== doors.length) throw new Error('doors count mismatch');

projects.forEach(function (p) {
  if (!p.id) throw new Error('project without id');
  if (!p.name) throw new Error('project ' + p.id + ' has no name');
});

let uploadCount = 0;
let missingUploads = [];
const albums = [].concat(catalog.materials, catalog.cabinets, catalog.doors);

albums.forEach(function (album) {
  if (!album || !Array.isArray(album.groups)) throw new Error('album without groups: ' + (album && album.id));
  album.groups.forEach(function (g) {
    if (!Array.isArray(g.pages)) throw new Error('group pages is not an array: ' + album.id + '/' + g.id);
    g.pages.forEach(function (ref) {
      if (typeof ref === 'number') return;
      assert.strictEqual(typeof ref, 'string', 'page ref must be number or string');
      const s = ref.trim();
      if (!s) throw new Error('empty page ref in ' + album.id + '/' + g.id);
      if (!isDirectRef(s)) return;
      uploadCount++;
      if (/^(https?:)?\/\//i.test(s) || /^data:/i.test(s)) return;
      const rel = s.replace(/^\.?\/+/, '');
      const full = path.join(root, rel);
      if (!fs.existsSync(full)) missingUploads.push(rel);
    });
  });
});

if (missingUploads.length) {
  console.warn('WARN: ' + missingUploads.length + ' uploaded image(s) not found locally:');
  missingUploads.slice(0, 10).forEach(function (f) { console.warn('  - ' + f); });
}

const cabinetPages = catalog.cabinets.reduce(function (sum, album) {
  return sum + album.groups.reduce(function (s, g) { return s + (g.pages || []).length; }, 0);
}, 0);

/* 首页轮播校验 */
const hero = loadHero();
if (!hero.data || !Array.isArray(hero.data.slides)) throw new Error('HERO.slides missing from hero-data.js');
if (!/class="slide/.test(hero.source)) throw new Error('hero render runtime missing from hero-data.js');
const heroInterval = Number(hero.data.interval);
if (!isFinite(heroInterval) || heroInterval < 1 || heroInterval > 60) {
  console.warn('WARN: hero interval out of range (1-60), front-end will fall back to 2s:', hero.data.interval);
}
const heroJson = readJson('hero.json');
if (hero.data.slides.length !== heroJson.slides.length) throw new Error('hero slides count mismatch');
hero.data.slides.forEach(function (s, i) {
  if (!s.image_mobile) throw new Error('hero slide ' + (i + 1) + ' has no mobile image');
  const rel = String(s.image_mobile).replace(/^\.?\/+/, '');
  if (!/^(https?:)?\/\//i.test(rel) && !fs.existsSync(path.join(root, rel))) {
    console.warn('WARN: hero slide ' + (i + 1) + ' mobile image not found:', rel);
  }
});

console.log('CMS data verified.');
console.log('projects:', projects.length);
console.log('materials albums:', catalog.materials.length);
console.log('cabinets albums:', catalog.cabinets.length);
console.log('cabinets pages:', cabinetPages);
console.log('doors albums:', catalog.doors.length);
console.log('uploaded images in catalog:', uploadCount);
console.log('hero slides:', hero.data.slides.length);
