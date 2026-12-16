import { readFile } from 'node:fs/promises';

const files = ['README.md', 'CHANGELOG.md', 'docs/OPERATIONS.md', 'docs/DEMO.md'];
const forbidden = [/ _заполнить_ /, /TODO\s+PR14/i];

for (const file of files) {
  const text = await readFile(file, 'utf8');
  if (text.trim().length === 0) {
    throw new Error(`Файл пуст: ${file}`);
  }
  for (const pattern of forbidden) {
    if (pattern.test(text)) {
      throw new Error(`Найден незаполненный маркер в ${file}`);
    }
  }
}

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const changelog = await readFile('CHANGELOG.md', 'utf8');
if (!changelog.includes(pkg.version)) {
  throw new Error('Версия package.json отсутствует в CHANGELOG.md');
}
console.log('Релизные документы в порядке, версия:', pkg.version);