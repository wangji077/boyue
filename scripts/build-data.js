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

function parsePages(text) {
  return String(text || '')
    .split(/[\n,，]+/)
    .map(function (s) { return s.trim(); })
    .filter(Boolean)
    .map(normalizePage);
}

function parseVr(text) {
  const out = {};
  String(text || '').split(/\n/).forEach(function (line) {
    const parts = line.split('|');
    if (parts.length < 2) return;
    const ref = parts[0].trim();
    const url = parts.slice(1).join('|').trim();
    if (!ref || !url) return;
    if (!out[ref]) out[ref] = [];
    out[ref].push(url);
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
      zh: album.note_zh || '',
      en: album.note_en || ''
    },
    groups: (album.groups || []).map(function (group) {
      return {
        id: group.id || '',
        zh: group.zh || '',
        en: group.en || '',
        pages: parsePages(group.pages_text)
      };
    })
  };
  const vr = parseVr(album.vr_text);
  if (Object.keys(vr).length) out.pagesVr = vr;
  return out;
}

const projects = readJson('projects.json').projects || [];
const materials = albumFromCms(readJson('materials.json'));
const cabinet = albumFromCms(readJson('cabinet.json'));
const fabric = albumFromCms(readJson('fabric.json'));
const lighting = albumFromCms(readJson('lighting.json'));
const doors = albumFromCms(readJson('doors.json'));

const catalog = {
  materials: [materials],
  cabinets: [cabinet, fabric, lighting],
  doors: [doors]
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

console.log('Generated projects-data.js and catalog-data.js from simple CMS JSON.');
