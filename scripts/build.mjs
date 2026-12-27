import { stripTypeScriptTypes } from 'node:module';
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';

// Bundle this project's named ES imports into a classic content script.
const root = process.cwd();
const modules = new Map();
async function visit(file) {
  const id = path.relative(root, file).replaceAll('\\', '/');
  if (modules.has(id)) return id;
  modules.set(id, '');
  let code = stripTypeScriptTypes(await readFile(file, 'utf8'), { mode: 'strip' });
  const imports = [...code.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/g)];
  for (const match of imports) {
    const [, names, specifier] = match;
    if (!specifier.startsWith('.')) throw new Error('External import: ' + specifier);
    const target = path.resolve(path.dirname(file), specifier);
    const targetId = await visit(target);
    const bindings = names.split(',').map(s => s.trim()).filter(Boolean)
      .map(s => s.replace(/\s+as\s+/, ': ')).join(', ');
    code = code.replace(match[0], `const { ${bindings} } = require(${JSON.stringify(targetId)});`);
  }
  const exports = [];
  code = code.replace(/\bexport\s+(?:async\s+)?(?:function|class|const|let)\s+([\w$]+)/g, (full, name) => {
    exports.push(name);
    return full.replace('export ', '');
  });
  code = code.replace(/\bexport\s*\{([^}]+)\};?/g, (_, names) => {
    for (const item of names.split(',').map(s => s.trim()).filter(Boolean)) {
      const [local, exported = local] = item.split(/\s+as\s+/);
      exports.push([local, exported]);
    }
    return '';
  });
  if (/\b(?:import|export)\s/.test(code)) throw new Error('Unsupported module syntax in ' + id);
  const assignments = exports.map(e => Array.isArray(e)
    ? `exports[${JSON.stringify(e[1])}] = ${e[0]};`
    : `exports[${JSON.stringify(e)}] = ${e};`).join('\n');
  modules.set(id, `function(exports, require) {\n${code}\n${assignments}\n}`);
  return id;
}
const entry = await visit(path.join(root, 'src/content.ts'));
const factories = [...modules].map(([id, code]) => `${JSON.stringify(id)}: ${code}`).join(',\n');
const bundle = `(() => {\n'use strict';\nconst modules = {\n${factories}\n};\nconst cache = {};\nfunction require(id) { if (cache[id]) return cache[id]; const exports = {}; cache[id] = exports; modules[id](exports, require); return exports; }\nrequire(${JSON.stringify(entry)});\n})();\n`;
await mkdir('dist', { recursive: true });
await writeFile('dist/content.js', bundle);
for (const file of ['manifest.json', 'popup.html', 'popup.js']) {
  await copyFile(path.join('extension', file), path.join('dist', file));
}
console.log('Built unpacked extension in dist/');
