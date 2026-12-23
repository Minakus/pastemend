// Author: Minakus
// A model of how a terminal damages a command: print it on a screen of `width`
// columns, copy the screen. Used by screen.test.js; run directly for the table.
const { clean } = require('../src/engine.js');

const COMMANDS = [
  'curl -sSL https://api.example.com/v2/projects/demo/releases/latest/assets?platform=windows -o release.zip',
  'curl -fsSL https://dl.example.com/tools/builder/releases/download/v2.40.0/builder_2.40.0_linux_amd64.tar.gz -o /tmp/builder.tar.gz',
  'curl -X POST https://api.example.com/v1/items -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" -H "Accept: application/json" -d @item.json',
  'wget -q "https://files.example.com/export?format=csv&from=2026-01-01&to=2026-02-01&columns=name,size,owner&sort=updated" -O export.csv',
  'docker run --rm -it --name worker -v /srv/data:/data -p 8080:8080 -e NODE_ENV=production example/worker:1.4 npm start',
  'docker build --build-arg VERSION=1.4.2 --tag registry.example.com/team/worker:1.4.2 --file docker/Dockerfile.production .',
  'aws s3 rm --recursive s3://company-bucket/backups/2024/project-alpha/old-snapshots/daily --exclude "*.keep" --dryrun',
  'aws s3 sync ./build s3://company-site/production --delete --cache-control max-age=3600 --exclude ".git/*"',
  'git clone --depth 1 --branch release-2026 --single-branch --no-tags https://github.com/example-org/example-repo.git vendor/example',
  'git push --force-with-lease origin feature/new-login-page-for-mobile--work-in-progress:refs/heads/preview--staging',
  'git log --oneline --graph --decorate --since=2026-01-01 --until=2026-02-01 --author=example -- src/engine test/engine',
  'npm install --save-dev typescript eslint prettier husky lint-staged @types/node @types/react vitest playwright',
  'npx --yes cross-env NODE_OPTIONS=--max-old-space-size=4096 webpack --mode production --config webpack.config.js',
  'kubectl get pods --all-namespaces --field-selector=status.phase=Failed -o json | jq ".items[].metadata.name" | sort | uniq -c',
  'kubectl --namespace production exec deploy/worker -- env DEBUG=1 node scripts/migrate.js --step 12 --confirm',
  'python -m pip install --upgrade --index-url https://pypi.example.com/simple --no-cache-dir example-package==1.26.4 numpy==1.26.4',
  'ffmpeg -i input-video-from-camera.mp4 -vf scale=1280:-1,fps=30 -c:v libx264 -crf 23 -preset slow -c:a aac -b:a 128k output.mp4',
  'ssh -i ~/.ssh/deploy_key -L 5432:localhost:5432 -N -o ServerAliveInterval=30 -o ExitOnForwardFailure=yes demo@bastion.example.com',
  'rsync -avz --delete --exclude node_modules --exclude .git ./project/ demo@files.example.com:/srv/www/project/',
  'gh release create v1.4.2 --title "Version 1.4.2" --notes "Fixes the parser and the last line bug" dist/app.zip dist/app.tar.gz',
  'make clean && make -j8 all && make install PREFIX=/opt/tool && rm -rf build/cache && echo finished building everything',
  'terraform apply -var region=eu-central-1 -var instance_type=t3.medium -target module.network -auto-approve -parallelism 4',
  'Get-ChildItem -Path C:\\Projects\\Demo -Recurse -Filter *.log -File -Force -ErrorAction SilentlyContinue | Remove-Item -WhatIf',
  'Invoke-WebRequest -Uri https://downloads.example.com/windows/installer?channel=stable&arch=x64 -OutFile installer.exe -UseBasicParsing',
  'sudo apt-get install --yes --no-install-recommends build-essential libssl-dev zlib1g-dev libbz2-dev libreadline-dev',
];

const ENDS_IN_URL = [
  'curl -s https://api.example.com/v2/projects/demo',
  'git clone https://github.com/example-organisation/example-project-name.git',
  'wget -qO- https://example.com/search?q=research+and+development',
  'curl -LO https://dl.example.com/tools/builder/releases/download/v2.40.0/builder_2.40.0_linux_amd64.tar.gz',
];

// Lines that are complete in themselves and may follow any command.
const NEXT_LINES = [
  'rm -rf /opt/tool', 'DEBUG=1 npm start', '# unpack it', 'ipython3', 'vendor/example', './run.sh --fast', 'systemctl restart example-service',
  '1a2b3c4 (HEAD -> main) Fix', 'TIMEOUT=30', 'npm test', 'https://github.com/example-org/example-repo/pull/12', '-rw-r--r-- 1 root root 12 a.csv',
  'mytool build', 'done', '{"ok": true}', 'users?active=1', '$ make', 'C:\\work>dir', '- first item', '~/bin/deploy production', 'numpy==1.26.4',
  'issues?state=open', 'R&D=12', '200', '4f9c1e7ab2d84c1f9a37b65e0c2d1f884f9c1e7a', '--rm removes the container when it exits',
  'demo@bastion.example.com: Permission denied (publickey).', '/blog/2026/02/second-post', '--force', '| output | of a table',
];

function cut(command, width, mode) {
  if (mode === 'character') return command.match(new RegExp(`.{1,${width}}`, 'g'));
  const lines = [''];
  for (let word of command.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length <= width) lines[lines.length - 1] += ` ${word}`;
    else {
      if (last) lines.push('');
      for (; word.length > width; word = word.slice(width)) lines.splice(-1, 0, word.slice(0, width));
      lines[lines.length - 1] = word;
    }
  }
  return lines;
}

function screen(lines, { width, margin, padded }) {
  return lines.map((l) => {
    const row = ' '.repeat(margin) + l;
    return padded ? row.padEnd(width) : row.trimEnd();
  }).join('\n') + '\n';
}

const tidy = (lines) => lines.map((l) => l.trim()).join('\n');

// 'repaired' | 'asked' | 'left' | 'wrong'. Wrong: anything but the original
// command or the pieces exactly as they were on the screen.
function outcome(pieces, whole, options) {
  const result = clean(screen(pieces, options));
  const got = tidy(result.text.trimEnd().split('\n'));
  if (got === tidy(whole)) return 'repaired';
  if (got !== tidy(pieces)) return 'wrong';
  return result.suggestions.length ? 'asked' : 'left';
}

function survey(onWrong = () => {}) {
  const table = {};
  for (const mode of ['word', 'character']) for (const padded of [false, true]) {
    const row = table[`${mode} wrap, ${padded ? 'padded' : 'not padded'}`] = { repaired: 0, asked: 0, left: 0, wrong: 0 };
    for (const command of COMMANDS) for (const margin of [0, 2]) for (let width = 60; width <= 120; width++) {
      const pieces = cut(command, width - 2 * margin, mode);
      if (pieces.length < 2) continue;
      const result = outcome(pieces, [command], { width, margin, padded });
      row[result]++;
      if (result === 'wrong') onWrong(pieces, { width, margin, padded, mode });
    }
  }
  return table;
}

module.exports = { COMMANDS, ENDS_IN_URL, NEXT_LINES, cut, screen, outcome, survey, tidy };
if (require.main === module) console.table(survey((...args) => console.log(args)));
