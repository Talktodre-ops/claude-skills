import fs from 'node:fs';
import path from 'node:path';
import { Project, Node, SyntaxKind, ts } from 'ts-morph';

const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', 'out']);
const TEST_FILE = /\.(spec|test|e2e-spec)\.[cm]?[jt]sx?$/;

export const isTest = (file) => TEST_FILE.test(file);
export const isSource = (file) => /\.tsx?$/.test(file) && !file.endsWith('.d.ts');
// Lines of code: blank lines and comment-only lines don't count (the cloc convention).
export function countLines(text) {
  let code = 0;
  let inBlock = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (inBlock) inBlock = !line.includes('*/');
    else if (line.startsWith('/*')) inBlock = !line.includes('*/');
    else if (line && !line.startsWith('//')) code++;
  }
  return code;
}

export function walk(dir, keep) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full, keep));
    else if (keep(full)) found.push(full);
  }
  return found;
}

// types: [] because client repos may have no node_modules; the map only needs
// symbols declared in the repo itself, and missing @types would add nothing.
export function openProject(srcDir, tsconfig) {
  const project = new Project({
    ...(tsconfig && { tsConfigFilePath: tsconfig }),
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: true,
    compilerOptions: { types: [] },
  });
  for (const file of walk(srcDir, (f) => isSource(f) && !isTest(f))) project.addSourceFileAtPath(file);
  return project;
}

export function resolveSpec(spec, fromFile, options) {
  return ts.resolveModuleName(spec, fromFile, options, ts.sys).resolvedModule?.resolvedFileName;
}

export function unwrap(node) {
  while (node && (Node.isParenthesizedExpression(node) || Node.isAsExpression(node) || Node.isSatisfiesExpression(node)
    || Node.isNonNullExpression(node) || Node.isTypeAssertion(node))) node = node.getExpression();
  return node;
}

// The declaration a name refers to, following import aliases. For a name imported
// from an uninstalled package the alias has no target, so the import itself is returned.
export function declOf(node) {
  const symbol = node?.getSymbol();
  if (!symbol) return undefined;
  const target = symbol.isAlias() ? symbol.getAliasedSymbol() : symbol;
  return target?.getDeclarations()[0] ?? symbol.getDeclarations()[0];
}

export function packageOf(decl) {
  const imp = decl?.getFirstAncestorByKind(SyntaxKind.ImportDeclaration);
  const spec = imp?.getModuleSpecifierValue();
  return spec && !spec.startsWith('.') ? spec : undefined;
}

export function classOf(node) {
  const decl = declOf(unwrap(node));
  return Node.isClassDeclaration(decl) ? decl : undefined;
}

// Folds an expression to a string through constants, enums, object properties and
// small helper functions. A part that cannot be folded becomes `hole` when one is
// given, else the whole fold fails. `args` binds a called helper's parameters.
export function evalStr(node, hole, depth = 0, args = new Map()) {
  node = unwrap(node);
  if (!node || depth > 12) return null;
  const fold = (n) => evalStr(n, hole, depth + 1, args);
  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) return node.getLiteralValue();
  if (Node.isNumericLiteral(node)) return String(node.getLiteralValue());
  if (Node.isTemplateExpression(node)) {
    let text = node.getHead().getLiteralText();
    for (const span of node.getTemplateSpans()) {
      const part = fold(span.getExpression()) ?? hole;
      if (part == null) return null;
      text += part + span.getLiteral().getLiteralText();
    }
    return text;
  }
  if (Node.isBinaryExpression(node) && node.getOperatorToken().getKind() === SyntaxKind.PlusToken) {
    const left = fold(node.getLeft()) ?? hole;
    const right = fold(node.getRight()) ?? hole;
    return left == null || right == null ? null : left + right;
  }
  if (Node.isCallExpression(node)) {
    let fn = declOf(node.getExpression());
    if (Node.isVariableDeclaration(fn)) fn = unwrap(fn.getInitializer());
    if (!(Node.isFunctionDeclaration(fn) || Node.isArrowFunction(fn) || Node.isFunctionExpression(fn))) return null;
    const body = fn.getBody();
    const returns = Node.isBlock(body) ? body.getDescendantsOfKind(SyntaxKind.ReturnStatement) : [];
    const result = Node.isBlock(body) ? (returns.length === 1 ? returns[0].getExpression() : undefined) : body;
    const bound = new Map(fn.getParameters().map((p, i) => [p, node.getArguments()[i]]));
    return evalStr(result, hole, depth + 1, bound);
  }
  if (Node.isIdentifier(node) || Node.isPropertyAccessExpression(node) || Node.isElementAccessExpression(node)) {
    let decl = declOf(node);
    if (args.has(decl)) return evalStr(args.get(decl), hole, depth + 1);
    if (Node.isShorthandPropertyAssignment(decl)) decl = decl.getValueSymbol()?.getDeclarations()[0];
    if (Node.isVariableDeclaration(decl) || Node.isPropertyAssignment(decl) || Node.isEnumMember(decl) || Node.isPropertyDeclaration(decl)) {
      return fold(decl.getInitializer());
    }
  }
  return null;
}

// Elements of an array as Nest reads them: spreads, nested arrays and array
// constants are flattened, and both branches of a conditional are kept.
export function* flatten(node, depth = 0) {
  node = unwrap(node);
  if (!node || depth > 12) return;
  if (Node.isArrayLiteralExpression(node)) {
    for (const el of node.getElements()) yield* flatten(Node.isSpreadElement(el) ? el.getExpression() : el, depth + 1);
  } else if (Node.isConditionalExpression(node)) {
    yield* flatten(node.getWhenTrue(), depth + 1);
    yield* flatten(node.getWhenFalse(), depth + 1);
  } else if (Node.isIdentifier(node)) {
    const decl = declOf(node);
    const init = Node.isVariableDeclaration(decl) && unwrap(decl.getInitializer());
    if (init && (Node.isArrayLiteralExpression(init) || Node.isConditionalExpression(init))) yield* flatten(init, depth + 1);
    else yield node;
  } else yield node;
}

export function prop(obj, name) {
  obj = unwrap(obj);
  const found = Node.isObjectLiteralExpression(obj) ? obj.getProperty(name) : undefined;
  if (Node.isPropertyAssignment(found)) return found.getInitializer();
  if (Node.isShorthandPropertyAssignment(found)) return found.getNameNode();
  return undefined;
}
