const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'assets', 'data');
const projectsDir = path.join(dataDir, 'projects');
const sourceFile = path.join(dataDir, 'projects.json');

if (!fs.existsSync(sourceFile)) {
  throw new Error('Missing assets/data/projects.json');
}

const projects = JSON.parse(fs.readFileSync(sourceFile, 'utf8')).projects || [];
if (!projects.length) throw new Error('No projects found');

fs.mkdirSync(projectsDir, { recursive: true });
fs.readdirSync(projectsDir)
  .filter(function (file) { return file.endsWith('.json'); })
  .forEach(function (file) { fs.unlinkSync(path.join(projectsDir, file)); });

projects.forEach(function (project) {
  if (!project.id) throw new Error('Project missing id: ' + (project.name || project.name_en || ''));
  fs.writeFileSync(
    path.join(projectsDir, project.id + '.json'),
    JSON.stringify(project, null, 2) + '\n',
    'utf8'
  );
});

fs.unlinkSync(sourceFile);

console.log('Split projects into', projects.length, 'files.');
