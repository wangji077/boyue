const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'assets', 'data');

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
}

function writeJson(name, value) {
  fs.writeFileSync(path.join(dataDir, name), JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function vrToText(vr) {
  const lines = [];
  if (Array.isArray(vr)) {
    vr.forEach(function (item) {
      if (!item || !item.ref) return;
      (item.urls || []).forEach(function (u) {
        const url = typeof u === 'string' ? u : (u && u.url);
        if (url) lines.push(item.ref + '|' + url);
      });
    });
    return lines.join('\n');
  }
  Object.keys(vr || {}).forEach(function (ref) {
    (vr[ref] || []).forEach(function (url) {
      lines.push(ref + '|' + url);
    });
  });
  return lines.join('\n');
}

function albumToSimple(album) {
  return {
    id: album.id || '',
    zh: album.zh || '',
    en: album.en || '',
    dir: album.dir || '',
    note_zh: (album.note && album.note.zh) || '',
    note_en: (album.note && album.note.en) || '',
    groups: (album.groups || []).map(function (group) {
      return {
        id: group.id || '',
        zh: group.zh || '',
        en: group.en || '',
        pages_text: (group.pages || []).map(String).join('\n')
      };
    }),
    vr_text: vrToText(album.pagesVr)
  };
}

const materials = readJson('materials.json').albums[0];
const cabinetAlbums = readJson('cabinets.json').albums;
const doors = readJson('doors.json').albums[0];

function findAlbum(id) {
  const album = cabinetAlbums.find(function (a) { return a.id === id; });
  if (!album) throw new Error('Missing cabinet album: ' + id);
  return album;
}

writeJson('materials.json', albumToSimple(materials));
writeJson('cabinet.json', albumToSimple(findAlbum('cabinet')));
writeJson('fabric.json', albumToSimple(findAlbum('fabric')));
writeJson('lighting.json', albumToSimple(findAlbum('lighting')));
writeJson('doors.json', albumToSimple(doors));

const oldCabinetsPath = path.join(dataDir, 'cabinets.json');
if (fs.existsSync(oldCabinetsPath)) fs.unlinkSync(oldCabinetsPath);

console.log('Simple CMS data initialized.');
