const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'assets', 'data');

const projectSource = fs.readFileSync(path.join(root, 'assets', 'js', 'projects-data.js'), 'utf8');
const PROJECTS = new Function(projectSource + '\nreturn PROJECTS;')();

const catalogSource = fs.readFileSync(path.join(root, 'assets', 'js', 'catalog-data.js'), 'utf8');
const scope = { window: {} };
new Function('window', catalogSource)(scope.window);
const CATALOG = scope.window.CATALOG;

function pageToString(page) {
  return String(page);
}

function vrToCms(vr) {
  if (!vr) return [];
  return Object.keys(vr).map(function (ref) {
    return {
      ref: ref,
      urls: (vr[ref] || []).map(function (url) { return { url: url }; })
    };
  });
}

function albumToCms(album) {
  return {
    id: album.id || '',
    zh: album.zh || '',
    en: album.en || '',
    dir: album.dir || '',
    note: {
      zh: (album.note && album.note.zh) || '',
      en: (album.note && album.note.en) || ''
    },
    groups: (album.groups || []).map(function (group) {
      return {
        id: group.id || '',
        zh: group.zh || '',
        en: group.en || '',
        pages: (group.pages || []).map(pageToString)
      };
    }),
    pagesVr: vrToCms(album.pagesVr)
  };
}

function writeJson(name, value) {
  fs.writeFileSync(path.join(dataDir, name), JSON.stringify(value, null, 2) + '\n', 'utf8');
}

writeJson('projects.json', { projects: PROJECTS });
writeJson('materials.json', { albums: (CATALOG.materials || []).map(albumToCms) });
writeJson('cabinets.json', { albums: (CATALOG.cabinets || []).map(albumToCms) });
writeJson('doors.json', { albums: (CATALOG.doors || []).map(albumToCms) });

console.log('CMS data initialized.');
console.log('projects:', PROJECTS.length);
console.log('materials:', (CATALOG.materials || []).length);
console.log('cabinets:', (CATALOG.cabinets || []).length);
console.log('doors:', (CATALOG.doors || []).length);
