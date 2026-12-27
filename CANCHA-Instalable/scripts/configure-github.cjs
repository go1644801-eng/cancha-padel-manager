const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const packagePath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const args = process.argv.slice(2);

async function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => rl.question(question, answer => { rl.close(); resolve(answer.trim()); }));
}

(async () => {
  const owner = args[0] || await ask('Tu usuario de GitHub (no el correo): ');
  const repo = args[1] || 'cancha-padel-manager';
  if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9._-]+$/.test(repo)) {
    console.error('El usuario o nombre del repositorio no tiene un formato válido.');
    process.exit(1);
  }
  pkg.repository = { type: 'git', url: `https://github.com/${owner}/${repo}.git` };
  pkg.build = pkg.build || {};
  pkg.build.publish = [{ provider: 'github', owner, repo, releaseType: 'release' }];
  fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log(`\nCANCHA quedó configurada para: https://github.com/${owner}/${repo}`);
  console.log('Asegurate de crear ese repositorio como PÚBLICO y subir allí todo el proyecto.');
})().catch(error => { console.error(error); process.exit(1); });
