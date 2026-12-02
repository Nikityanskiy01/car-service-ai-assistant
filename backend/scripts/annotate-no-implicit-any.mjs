#!/usr/bin/env node
/**
 * One-shot S42 helper: add explicit types to parameters/bindings flagged by noImplicitAny.
 * Primitive names get real types; Express names get express types; the rest get `any`
 * so the compiler flag can turn on without a week of domain modeling.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'tsconfig.json');
const { config } = ts.readConfigFile(configPath, (p) => fs.readFileSync(p, 'utf8'));
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
parsed.options.noImplicitAny = true;
parsed.options.strictNullChecks = false;

const STRING_NAMES = new Set([
  'id', 'userid', 'email', 'token', 'ip', 'ua', 'useragent', 'phone', 'password', 'hash',
]);
const NUMBER_NAMES = new Set([
  'i', 'j', 'n', 'page', 'pagesize', 'limit', 'offset', 'take', 'skip', 'port', 'ttl', 'timeout', 'ms',
]);
const BOOL_NAMES = new Set(['enabled', 'force']);

function typeForName(raw, fileName) {
  const n = String(raw || '').replace(/^_+/, '').toLowerCase();
  const httpFile = /\/(middleware|modules\/.+\/.*\.router)\.ts$|\/app\.ts$/.test(fileName.replaceAll('\\', '/'));
  if (httpFile && (n === 'req' || n === 'request')) return "import('express').Request";
  if (httpFile && (n === 'res' || n === 'response')) return "import('express').Response";
  if (httpFile && n === 'next') return "import('express').NextFunction";
  if (n === 'buffer' || n === 'buf') return 'Buffer';
  if (STRING_NAMES.has(n)) return 'string';
  if (NUMBER_NAMES.has(n)) return 'number';
  if (BOOL_NAMES.has(n)) return 'boolean';
  return 'any';
}

function findContaining(node, pos, kind) {
  let hit = null;
  const visit = (n) => {
    if (pos < n.getStart() || pos >= n.getEnd()) return;
    if (n.kind === kind) hit = n;
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hit;
}

function insertPosForParam(param) {
  if (param.questionToken) return param.questionToken.end;
  return param.name.getEnd();
}

const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
const diags = ts.getPreEmitDiagnostics(program).filter((d) => d.file && (d.code === 7006 || d.code === 7031));

const byFile = new Map();
for (const d of diags) {
  const file = d.file.fileName;
  if (!byFile.has(file)) byFile.set(file, []);
  byFile.get(file).push(d);
}

let filesTouched = 0;
let inserts = 0;

for (const [fileName, list] of byFile) {
  const sf = program.getSourceFile(fileName);
  if (!sf) continue;
  const edits = [];
  const seen = new Set();

  for (const d of list) {
    const pos = d.start;
    if (d.code === 7006) {
      const param = findContaining(sf, pos, ts.SyntaxKind.Parameter);
      if (!param || param.type) continue;
      const at = insertPosForParam(param);
      if (seen.has(at)) continue;
      seen.add(at);
      const nameText = param.name.getText(sf);
      const ident = param.name.kind === ts.SyntaxKind.Identifier ? nameText : 'value';
      edits.push({ at, text: `: ${typeForName(ident, fileName)}` });
    } else if (d.code === 7031) {
      const binding = findContaining(sf, pos, ts.SyntaxKind.BindingElement);
      if (!binding) continue;
      let parent = binding.parent;
      while (parent && parent.kind !== ts.SyntaxKind.Parameter && parent.kind !== ts.SyntaxKind.VariableDeclaration) {
        parent = parent.parent;
      }
      if (!parent || parent.type) continue;
      const at = parent.name.getEnd();
      if (seen.has(at)) continue;
      seen.add(at);
      edits.push({ at, text: ': any' });
    }
  }

  if (!edits.length) continue;
  edits.sort((a, b) => b.at - a.at);
  let text = sf.getFullText();
  for (const edit of edits) {
    text = text.slice(0, edit.at) + edit.text + text.slice(edit.at);
    inserts += 1;
  }
  fs.writeFileSync(fileName, text);
  filesTouched += 1;
}

let nullLets = 0;
for (const fileName of parsed.fileNames) {
  if (!fileName.endsWith('.ts')) continue;
  let text = fs.readFileSync(fileName, 'utf8');
  const next = text.replace(/\blet (\w+) = null\b/g, (m, name) => {
    nullLets += 1;
    return `let ${name}: any = null`;
  });
  if (next !== text) fs.writeFileSync(fileName, next);
}

console.log(`annotated ${inserts} sites in ${filesTouched} files; typed ${nullLets} null lets`);
