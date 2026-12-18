const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'assets', 'data');
const jsDir = path.join(root, 'assets', 'js');

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
}

function normalizePage(page) {
  if (typeof page === 'string' && /^\d+$/.test(page)) return Number(page);
  return page;
}

function vrFromCms(list) {
  const out = {};
  (list || []).forEach(function (item) {
    if (!item || !item.ref) return;
    const urls = (item.urls || []).map(function (u) { return u && u.url; }).filter(Boolean);
    if (urls.length) out[item.ref] = urls;
  });
  return out;
}

function albumFromCms(album) {
  const out = {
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
        pages: (group.pages || []).map(normalizePage)
      };
    })
  };
  const vr = vrFromCms(album.pagesVr);
  if (Object.keys(vr).length) out.pagesVr = vr;
  return out;
}

const projects = readJson('projects.json').projects || [];
const materials = readJson('materials.json').albums || [];
const cabinets = readJson('cabinets.json').albums || [];
const doors = readJson('doors.json').albums || [];

const catalog = {
  materials: materials.map(albumFromCms),
  cabinets: cabinets.map(albumFromCms),
  doors: doors.map(albumFromCms)
};

const projectHeader = [
  '/* ==========================================================================',
  '   作品数据层（中英双语）',
  '   本文件由 scripts/build-data.js 从 assets/data/projects.json 自动生成。',
  '   请勿直接修改；请在网站后台 /admin/ 中编辑。',
  '   ========================================================================== */'
].join('\n');

const catalogHeader = [
  '/* 博粤美装 · 在线图册数据',
  ' * 本文件由 scripts/build-data.js 从 assets/data/*.json 自动生成。',
  ' * 请勿直接修改；请在网站后台 /admin/ 中编辑。',
  ' */'
].join('\n');

const projectRuntime = fs.readFileSync(path.join(__dirname, 'projects-runtime.js'), 'utf8');

fs.writeFileSync(
  path.join(jsDir, 'projects-data.js'),
  projectHeader + '\nvar PROJECTS = ' + JSON.stringify(projects, null, 2) + ';\n\n' + projectRuntime,
  'utf8'
);

fs.writeFileSync(
  path.join(jsDir, 'catalog-data.js'),
  catalogHeader + '\nwindow.CATALOG = ' + JSON.stringify(catalog, null, 2) + ';\n',
  'utf8'
);

console.log('Generated projects-data.js and catalog-data.js from CMS JSON.');
