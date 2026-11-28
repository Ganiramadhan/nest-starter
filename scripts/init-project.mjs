import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const RENAMED_FILES = [
  '.env.example',
  '.env',
  'docker-compose.yml',
  'package.json',
  'src/app.setup.ts',
  'src/config/env.ts',
  'test/e2e/run.cjs',
];

const VALID_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const MAX_NAME_LENGTH = 30;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function rename(name) {
  if (!VALID_NAME.test(name) || name.length > MAX_NAME_LENGTH) {
    fail(
      `Use a lowercase name such as "order-service", up to ${MAX_NAME_LENGTH} characters.`,
    );
  }
  const words = name.split('-');
  const replacements = [
    ['nest-starter', name],
    ['nest_starter', words.join('_')],
    [
      'Nest Starter',
      words.map((word) => word[0].toUpperCase() + word.slice(1)).join(' '),
    ],
  ];

  for (const file of RENAMED_FILES.filter((path) => existsSync(path))) {
    const content = readFileSync(file, 'utf8');
    const renamed = replacements.reduce(
      (text, [from, to]) => text.replaceAll(from, to),
      content,
    );
    if (renamed !== content) writeFileSync(file, renamed);
  }
  console.log(`Renamed the project to "${name}".`);
}

function createEnvFile() {
  if (!existsSync('.env')) {
    copyFileSync('.env.example', '.env');
    console.log('Created .env from .env.example.');
  }
  const content = readFileSync('.env', 'utf8');
  const emptySecret = /^JWT_SECRET=[ \t]*$/m;
  if (!emptySecret.test(content)) return;

  const secret = randomBytes(48).toString('base64');
  writeFileSync('.env', content.replace(emptySecret, `JWT_SECRET=${secret}`));
  console.log('Generated JWT_SECRET in .env.');
}

if (!existsSync('.env.example')) fail('Run this from the project root.');

const [name] = process.argv.slice(2);
createEnvFile();
if (name) rename(name);
