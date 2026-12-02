#!/usr/bin/env node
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

const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
const diags = ts.getPreEmitDiagnostics(program).filter((d) => d.file);

function nodeAt(sf, pos, predicate) {
  let hit = null;
  const visit = (n) => {
    if (pos < n.getStart() || pos >= n.getEnd()) return;
    if (predicate(n)) hit = n;
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return hit;
}

const byFile = new Map();
for (const d of diags) {
  const name = d.file.fileName;
  if (!byFile.has(name)) byFile.set(name, []);
  byFile.get(name).push(d);
}

let editsN = 0;
for (const [fileName, list] of byFile) {
  const sf = program.getSourceFile(fileName);
  if (!sf) continue;
  /** @type {{start:number,end:number,text:string}[]} */
  const edits = [];
  const seen = new Set();

  for (const d of list) {
    const pos = d.start;
    const key = `${d.code}:${pos}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (d.code === 7034 || d.code === 7005) {
      const decl = nodeAt(sf, pos, (n) => n.kind === ts.SyntaxKind.VariableDeclaration);
      if (!decl || decl.type) continue;
      const at = decl.name.getEnd();
      const isArr = decl.initializer && ts.isArrayLiteralExpression(decl.initializer);
      edits.push({ start: at, end: at, text: isArr ? ': any[]' : ': any' });
    } else if (d.code === 7006) {
      const param = nodeAt(sf, pos, (n) => n.kind === ts.SyntaxKind.Parameter);
      if (!param || param.type) continue;
      const at = param.questionToken ? param.questionToken.end : param.name.getEnd();
      edits.push({ start: at, end: at, text: ': any' });
    } else if (d.code === 7018) {
      const prop = nodeAt(sf, pos, (n) => n.kind === ts.SyntaxKind.PropertyAssignment);
      if (!prop || !prop.initializer) continue;
      const init = prop.initializer;
      edits.push({ start: init.getStart(), end: init.getEnd(), text: `(${init.getText(sf)} as any)` });
    } else if (d.code === 7053) {
      const access = nodeAt(sf, pos, (n) => n.kind === ts.SyntaxKind.ElementAccessExpression);
      if (!access) continue;
      const expr = access.expression;
      edits.push({ start: expr.getStart(), end: expr.getEnd(), text: `(${expr.getText(sf)} as any)` });
    } else if (d.code === 7023 || d.code === 7024) {
      const fn = nodeAt(sf, pos, (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n));
      if (!fn || fn.type) continue;
      const at = fn.parameters.end + 1; // after ')'
      // more reliable: close paren of parameter list
      const close = fn.parameters.hasTrailingComma
        ? fn.parameters.end
        : fn.body
          ? fn.body.getStart()
          : fn.end;
      // insert before body
      const insertAt = fn.body ? fn.body.getStart() : close;
      edits.push({ start: insertAt, end: insertAt, text: ': any ' });
    } else if (d.code === 2339 || d.code === 2345 || d.code === 2322) {
      const access = nodeAt(sf, pos, (n) => n.kind === ts.SyntaxKind.PropertyAccessExpression);
      if (access && d.code === 2339) {
        const expr = access.expression;
        edits.push({ start: expr.getStart(), end: expr.getEnd(), text: `(${expr.getText(sf)} as any)` });
      }
    }
  }

  if (!edits.length) continue;
  edits.sort((a, b) => b.start - a.start);
  let text = sf.getFullText();
  const applied = new Set();
  for (const e of edits) {
    const k = `${e.start}:${e.end}:${e.text}`;
    if (applied.has(k)) continue;
    applied.add(k);
    text = text.slice(0, e.start) + e.text + text.slice(e.end);
    editsN += 1;
  }
  fs.writeFileSync(fileName, text);
}

console.log(`applied ${editsN} remaining edits`);
