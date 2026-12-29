// ============================================================================
// COLLECTS THE TEXT TO TRANSLATE
//
//   node scripts/collect-text.mjs            says what each language still lacks
//   node scripts/collect-text.mjs --list es  prints the missing texts, one per line
//
// tests/unit/language.test.ts fails while something is missing.
//
// Text stays in English in the source, and that English is the key in src/languages/*.json.
// Parts that change become {0}, {1}: "{0} more drinks ready". A choice between two words
// in the middle of a sentence gives one text for each.
//
// Workflow: read every source file, take the texts a person can see, compare.
// ============================================================================
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(folder, e.name)) : [join(folder, e.name)]));
/** No text for people in these, or text that must stay as it is. */
const SKIP = /menuWords|brands\.ts$|shapes\.ts|[\\/]languages[\\/]|worker\.ts|labels?\.ts$|reader\.ts|pdf\.ts|page\.ts|constellations|sources/;
const KEEP_LABELS = /data[\\/]labels\.ts$/;
/** Attributes that hold text. Everything else on an element is code. */
const TEXT_PROPS = new Set(['aria-label', 'placeholder', 'title', 'alt', 'label', 'hint', 'note', 'text', 'use', 'children', 'name', 'action', 'lead']);
/** Fields of the data that are no text for people. */
const CODE_FIELDS = new Set(['id', 'icon', 'color', 'href', 'art', 'source', 'sources', 'url', 'className', 'type', 'kind', 'aka', 'lines', 'ref', 'taste', 'subs', 'screen', 'key', 'mark', 'base', 'path']);
/** Calls whose words nobody sees. */
const CODE_CALLS = /^(querySelector(All)?|closest|matches|addEventListener|removeEventListener|getContext|getItem|setItem|matchMedia|Error|RegExp|import|includes|startsWith|endsWith|split|join|replace|replaceAll|dispatchEvent|createElement|getElementById|setProperty|getPropertyValue|setAttribute|log|warn|error|fetch|URL|registerPlugin|toDataURL|make|spirit|test|exec|match|animate|CustomEvent|go|swap)$/;

const PLACE = '\u0000';
/** All forms a piece of code can take as text, with PLACE for what is only known later. */
function forms(node) {
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return forms(node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isConditionalExpression(node)) return [...forms(node.whenTrue), ...forms(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) return cross([forms(node.left), forms(node.right)]);
    if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return ['', ...forms(node.right)];
    if ([ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) return [...forms(node.left), ...forms(node.right)];
  }
  if (ts.isTemplateExpression(node)) return cross([[node.head.text], ...node.templateSpans.flatMap((s) => [forms(s.expression), [s.literal.text]])]);
  if (ts.isJsxFragment(node)) return cross(node.children.map(child));
  if (node.kind === ts.SyntaxKind.NullKeyword || node.kind === ts.SyntaxKind.FalseKeyword || (ts.isIdentifier(node) && node.text === 'undefined')) return [''];
  return [PLACE];
}
function cross(parts) {
  let all = [''];
  for (const list of parts) {
    const some = [...new Set(list)];
    all = all.length * some.length > 48 ? all.map((a) => a + (some.includes(PLACE) ? PLACE : some[0])) : all.flatMap((a) => some.map((b) => a + b));
  }
  return all;
}
/** Text between tags, with the line breaks taken out the way JSX does. */
const jsxText = (raw) => { const lines = raw.replace(/\r/g, '').split('\n'); return lines.map((l, i) => (i ? l.trimStart() : l)).map((l, i) => (i < lines.length - 1 ? l.trimEnd() : l)).filter(Boolean).join(' '); };
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': '\u00a0' };
function child(node) {
  if (ts.isJsxText(node)) return [jsxText(node.text).replace(/&\w+;/g, (e) => ENTITIES[e] ?? e)];
  if (ts.isJsxExpression(node)) return node.expression ? forms(node.expression) : [''];
  return [PLACE];
}

export function collect(root = '.') {
  const found = new Map();
  const add = (text, from) => {
    // What stands at the ends and is only known later is no part of the sentence.
    const clean = text.replace(new RegExp(`^[\\s${PLACE}]+|[\\s${PLACE}]+$`, 'g'), (ends) => ends);
    let n = 0;
    const key = clean.trim().replace(new RegExp(`${PLACE}+`, 'g'), () => `{${n++}}`);
    if (!/[a-zA-Z]{2}/.test(key.replace(/\{\d+\}/g, ''))) return;
    if (!found.has(key)) found.set(key, from);
  };
  for (const file of files(join(root, 'src')).filter((f) => /\.tsx?$/.test(f) && (!SKIP.test(f) || KEEP_LABELS.test(f)))) {
    const from = relative(root, file).replaceAll('\\', '/');
    const data = from.startsWith('src/data/');
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const looksLikeText = (t) => /[A-Za-z]{2,}[^/#]* [A-Za-z{(\u0000]/.test(t) || /^[A-Z][a-zé]{2,}/.test(t);
    const visit = (node) => {
      if (ts.isImportDeclaration(node) || ts.isTypeNode(node) || ts.isRegularExpressionLiteral(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
      if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
        const kids = node.children;
        if (kids.some((k) => (ts.isJsxText(k) && /[A-Za-z]{2}/.test(k.text)) || (ts.isJsxExpression(k) && k.expression && forms(k.expression).some((f) => f !== PLACE && /[A-Za-z]{2}/.test(f))))) for (const text of cross(kids.map(child))) add(text, from);
        if (ts.isJsxElement(node)) visit(node.openingElement);
        for (const k of kids) if (!ts.isJsxText(k) && !(ts.isJsxExpression(k) && k.expression && !hasMarkup(k.expression))) visit(k);
        return;
      }
      if (ts.isJsxAttribute(node)) {
        const name = node.name.getText(source);
        if (node.initializer && TEXT_PROPS.has(name)) { const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer; if (value && !hasMarkup(value)) for (const text of forms(value)) add(text, from); }
        if (node.initializer && ts.isJsxExpression(node.initializer)) visit(node.initializer);
        return;
      }
      if (ts.isPropertyAssignment(node)) { const name = node.name.getText(source).replace(/['"]/g, ''); if (CODE_FIELDS.has(name)) return; }
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) { const name = node.expression.getText(source).split('.').at(-1); if (CODE_CALLS.test(name) && !(data && /^(make|spirit)$/.test(name))) { ts.forEachChild(node, (c) => (hasMarkup(c) ? visit(c) : null)); return; } }
      if (ts.isBinaryExpression(node) && /^(===|!==|in)$/.test(node.operatorToken.getText(source))) return;
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
        for (const text of forms(node)) if (looksLikeText(text) && !/^[#./]|[<>=]{1}["'\w]|^\w+-\w+$|^[a-z-]+ [\d.]+|px|var\(|\bsvg\b/.test(text)) add(text, from);
        return;
      }
      ts.forEachChild(node, (c) => visit(c));
    };
    const hasMarkup = (node) => { let yes = false; const look = (n) => { if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) yes = true; else if (!yes) ts.forEachChild(n, look); }; look(node); return yes; };
    visit(source);
  }
  return found;
}

/** The same in every language: names, and words that belong to the code. */
const KEEP = /^(Cosmic\{0\}|Cosmic (Zero|Mixology)|Zero|Mixology|English|Español|Collins|My \{0\}|oz|ml|[a-z]+|(button|card|recipe) [a-z ]+|(taste|style|base|has|page) \{0\}|rotate\(.*|"\w+ Grotesk.*|"\w+ Grotesque.*|\(prefers.*|not all|(herbal|orange) liqueur|gin tonic|soda water|simple syrup|\{0\} and \{1\}|Strain|\{0\} into the \{1\}.*|Garden Party[^]*|.*\.This update has.*|\{0\}This update has.*)$/;
/** Texts of the app that a dictionary does not have. `names` are the drinks. */
export function missing(words, names, root = '.') {
  const known = new Set(names);
  return [...collect(root)].filter(([key]) => !words[key] && !KEEP.test(key) && !key.split(', ').every((name) => known.has(name)));
}

if (process.argv[1]?.endsWith('collect-text.mjs')) {
  const found = collect();
  const [, , mode, language] = process.argv;
  const known = (code) => { try { return JSON.parse(readFileSync(`src/languages/${code}.json`, 'utf8')); } catch { return {}; } };
  if (mode === '--list') for (const [key, from] of found) { if (!known(language)[key]) console.log(`${from}\t${key}`); }
  else for (const f of ['es']) { const have = known(f); console.log(`${f}: ${[...found.keys()].filter((k) => !have[k]).length} of ${found.size} texts missing`); }
}
