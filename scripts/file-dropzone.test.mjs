import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileMatchesAccept, pickDroppedFiles } from '../src/lib/fileAccept.ts';

const f = (name, type) => ({ name, type });

test('accept: extensões, curingas e tipos exatos', () => {
  assert.equal(fileMatchesAccept(f('pi.PDF', 'application/pdf'), 'application/pdf,image/*'), true);
  assert.equal(fileMatchesAccept(f('foto.jpg', 'image/jpeg'), 'application/pdf,image/*'), true);
  assert.equal(fileMatchesAccept(f('video.mp4', 'video/mp4'), 'application/pdf,image/*'), false);
  assert.equal(fileMatchesAccept(f('pontos.XLSX', ''), '.xlsx,.csv'), true);
  assert.equal(fileMatchesAccept(f('pontos.ods', ''), '.xlsx,.csv'), false);
  assert.equal(fileMatchesAccept(f('qualquer.bin', ''), ''), true);
  assert.equal(fileMatchesAccept(f('qualquer.bin', ''), undefined), true);
});

test('campo de um arquivo só fica com o primeiro aceito', () => {
  const files = [f('a.txt', 'text/plain'), f('b.png', 'image/png'), f('c.png', 'image/png')];
  const one = pickDroppedFiles(files, 'image/*', false);
  assert.deepEqual(one.accepted.map((x) => x.name), ['b.png']);
  assert.deepEqual(one.rejected.map((x) => x.name), ['a.txt']);
  const many = pickDroppedFiles(files, 'image/*', true);
  assert.deepEqual(many.accepted.map((x) => x.name), ['b.png', 'c.png']);
});

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

test('todo campo de upload da plataforma aceita arrastar e soltar', () => {
  const missing = walk('src')
    .filter((p) => /type="file"/.test(readFileSync(p, 'utf8')))
    .filter((p) => {
      const src = readFileSync(p, 'utf8');
      return !src.includes('<FileDropZone') && !/onDrop=/.test(src);
    });
  assert.deepEqual(missing, []);
});
