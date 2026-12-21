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

const CATEGORY_MAP = {
  villa: { zh: '别墅大宅', en: 'Villa' },
  apartment: { zh: '住宅空间', en: 'Residential' },
  commercial: { zh: '商业空间', en: 'Commercial' },
  hotel: { zh: '酒店民宿', en: 'Hotel' }
};

function projectSortKey(id) {
  const n = parseInt(String(id || '').replace(/\D+/g, ''), 10);
  return isNaN(n) ? 999999 : n;
}

function projectFromCms(data, fileName) {
  const id = data.id || path.basename(fileName, '.json');
  const category = CATEGORY_MAP[data.cat] || { zh: data.catName || '', en: data.catName_en || '' };
  return {
    id: id,
    name: data.name || '',
    name_en: data.name_en || '',
    cat: data.cat || '',
    catName: category.zh,
    catName_en: category.en,
    loc: data.loc || '',
    loc_en: data.loc_en || '',
    cover: data.cover || '',
    vr: data.vr || '',
    intro: data.intro || '',
    intro_en: data.intro_en || '',
    gallery: (data.gallery || []).map(function (item) {
      return {
        src: item.src || '',
        cap: item.cap || '',
        cap_en: item.cap_en || ''
      };
    })
  };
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
      const uploads = (group.new_images || [])
        .map(function (item) {
          if (!item) return '';
          return typeof item === 'string' ? item : (item.image || '');
        })
        .filter(Boolean);
      return {
        id: group.id || '',
        zh: group.zh || '',
        en: group.en || '',
        pages: parsePages(group.pages_text).concat(uploads)
      };
    })
  };
  const vr = parseVr(album.vr_text);
  if (Object.keys(vr).length) out.pagesVr = vr;
  return out;
}

const projectsDir = path.join(dataDir, 'projects');
const projects = fs.readdirSync(projectsDir)
  .filter(function (file) { return file.endsWith('.json'); })
  .map(function (file) {
    return projectFromCms(JSON.parse(fs.readFileSync(path.join(projectsDir, file), 'utf8')), file);
  })
  .sort(function (a, b) { return projectSortKey(a.id) - projectSortKey(b.id); });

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
const heroRuntime = fs.readFileSync(path.join(__dirname, 'hero-runtime.js'), 'utf8');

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

/* 首页轮播：由 assets/data/hero.json 生成，拼接渲染运行时 */
const hero = readJson('hero.json');
const heroHeader = [
  '/* 博粤美装 · 首页轮播数据',
  ' * 本文件由 scripts/build-data.js 从 assets/data/hero.json 自动生成。',
  ' * 请勿直接修改；请在网站后台 /admin/ 中编辑。',
  ' */'
].join('\n');
fs.writeFileSync(
  path.join(jsDir, 'hero-data.js'),
  heroHeader + '\nwindow.HERO = ' + JSON.stringify(hero, null, 2) + ';\n\n' + heroRuntime,
  'utf8'
);

console.log('Generated projects-data.js, catalog-data.js and hero-data.js from simple CMS JSON.');
