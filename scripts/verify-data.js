const fs = require('fs');
const path = require('path');
const assert = require('assert');
const cp = require('child_process');

const root = path.resolve(__dirname, '..');

function gitShow(file) {
  return cp.execFileSync('git', ['-C', root, 'show', 'HEAD:' + file], { encoding: 'utf8' });
}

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

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(root, 'assets', 'data', name), 'utf8'));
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

const oldProjectSource = gitShow('assets/js/projects-data.js');
const oldProjects = new Function(oldProjectSource + '\nreturn PROJECTS;')();
const oldCatalogSource = gitShow('assets/js/catalog-data.js');
const oldScope = { window: {} };
new Function('window', oldCatalogSource)(oldScope.window);
const oldCatalog = oldScope.window.CATALOG;

assert.deepStrictEqual(projects, oldProjects, 'projects data changed after CMS migration');
assert.deepStrictEqual(catalog, oldCatalog, 'catalog data changed after CMS migration');

const projectSource = fs.readFileSync(path.join(root, 'assets', 'js', 'projects-data.js'), 'utf8');
if (!/function renderCards/.test(projectSource)) throw new Error('renderCards missing from projects-data.js');

if (projects.length !== projectData.projects.length) throw new Error('projects count mismatch');
if (catalog.materials.length !== materials.length) throw new Error('materials count mismatch');
if (catalog.cabinets.length !== cabinets.length) throw new Error('cabinets count mismatch');
if (catalog.doors.length !== doors.length) throw new Error('doors count mismatch');

const cabinetPages = catalog.cabinets.reduce(function (sum, album) {
  return sum + album.groups.reduce(function (s, g) { return s + (g.pages || []).length; }, 0);
}, 0);

console.log('CMS data verified.');
console.log('projects:', projects.length);
console.log('materials albums:', catalog.materials.length);
console.log('cabinets albums:', catalog.cabinets.length);
console.log('cabinets pages:', cabinetPages);
console.log('doors albums:', catalog.doors.length);
