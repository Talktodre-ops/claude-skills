import fs from 'node:fs';
import path from 'node:path';
import { Node, SyntaxKind } from 'ts-morph';
import { declOf, evalStr, prop, resolveSpec, unwrap } from '../lib/ts.mjs';

// Files the framework loads by name, so nothing imports them.
const ENTRY_FILES = /^(page|layout|route|loading|error|not-found|global-error|global-not-found|template|default|middleware|proxy|instrumentation(-client)?|robots|sitemap|manifest|opengraph-image|twitter-image|icon|apple-icon|main|index)\.[jt]sx?$/;
const HOOK = /^use(?:Lazy)?(\w+?)(?:Infinite)?(?:Query|Mutation|QueryState|QuerySubscription)$/;
const HTTP_EXPORTS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const lowerFirst = (s) => s[0].toLowerCase() + s.slice(1);

// Plain TypeScript app: a node per file, grouped by folder, with import edges.
export function files(app, project, ctx, appDir) {
  const fileId = (file) => `${app.id}:${ctx.rel(file)}`;
  const options = project.getCompilerOptions();
  const inRoutes = (file) => appDir && file.startsWith(appDir + path.sep);
  const segment = (s) => s.replace(/^\[\[?\.{3}(.+?)\]?\]$/, '*$1').replace(/^\[(.+)\]$/, ':$1');
  const routeOf = (file) => '/' + path.relative(appDir, path.dirname(file)).split(path.sep)
    .filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@')).map(segment).join('/');

  for (const sf of project.getSourceFiles()) {
    const file = sf.getFilePath();
    const dirs = inRoutes(file)
      ? ['routes', ...routeOf(file).split('/').filter(Boolean)]
      : path.relative(app.srcDir, path.dirname(file)).split(path.sep).filter(Boolean);
    let parent = app.id;
    dirs.forEach((dir, i) => {
      const id = `${app.id}:dir:${dirs.slice(0, i + 1).join('/')}`;
      ctx.node(id, { kind: 'folder', label: dirs[0] === 'routes' && i > 0 ? `/${dir}` : dir, parent, group: dirs[0] === 'routes' && i === 0 });
      parent = id;
    });
    const base = path.basename(file);
    const kind = inRoutes(file) && /^(page|route|layout)\./.test(base) ? base.split('.')[0] : 'file';
    if (kind === 'route') {
      for (const method of sf.getExportedDeclarations().keys()) {
        if (HTTP_EXPORTS.has(method)) ctx.routes.push({ app: app.id, owner: fileId(file), method, path: routeOf(file), local: routeOf(file) });
      }
    }
    ctx.node(fileId(file), {
      kind, parent, file: ctx.rel(file), loc: ctx.lines(file), specs: ctx.specs(file),
      label: kind === 'file' ? base : `${routeOf(file)}${kind === 'page' ? '' : ` (${kind})`}`,
      entry: ENTRY_FILES.test(base) || undefined,
    });
  }

  for (const sf of project.getSourceFiles()) {
    const from = fileId(sf.getFilePath());
    const link = (spec, kind) => {
      const target = spec && resolveSpec(spec, sf.getFilePath(), options);
      if (target && ctx.nodes.has(fileId(target))) ctx.edge(from, fileId(target), kind);
    };
    for (const imp of sf.getImportDeclarations()) {
      link(imp.getModuleSpecifierValue(), 'imports');
      // Through a barrel, the file that declares each name is the real dependency.
      for (const name of [imp.getDefaultImport(), ...imp.getNamedImports().map((s) => s.getNameNode())].filter(Boolean)) {
        const declFile = declOf(name)?.getSourceFile();
        if (declFile && declFile !== sf && ctx.nodes.has(fileId(declFile.getFilePath()))) ctx.edge(from, fileId(declFile.getFilePath()), 'imports');
      }
    }
    for (const exp of sf.getExportDeclarations()) link(exp.getModuleSpecifierValue(), 're-exports');
    for (const call of sf.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      if (call.getExpression().getKind() === SyntaxKind.ImportKeyword) link(evalStr(call.getArguments()[0]), 'imports');
    }
  }
  const imported = new Set(ctx.edges.filter((e) => e.kind === 'imports' || e.kind === 're-exports').map((e) => e.to));
  for (const sf of project.getSourceFiles()) {
    const node = ctx.nodes.get(fileId(sf.getFilePath()));
    if (node.kind === 'file' && !node.entry && !imported.has(node.id)) node.unused = true;
  }
  return (at) => fileId(at.getSourceFile().getFilePath());
}

export function next(app, project, ctx) {
  const appDir = ['app', 'src/app'].map((d) => path.join(app.dir, d)).find((d) => fs.existsSync(d));
  const ownerAt = files(app, project, ctx, appDir);
  const fileId = (sf) => ownerAt(sf);
  const endpointsBySlice = new Map();

  for (const sf of project.getSourceFiles()) {
    if (!/createApi|injectEndpoints/.test(sf.getFullText())) continue;
    for (const call of sf.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      const callee = call.getExpression();
      const isSlice = callee.getText() === 'createApi' || (Node.isPropertyAccessExpression(callee) && callee.getName() === 'injectEndpoints');
      const sliceVar = isSlice && call.getFirstAncestorByKind(SyntaxKind.VariableDeclaration);
      if (!sliceVar) continue;
      const byName = new Map();
      endpointsBySlice.set(sliceVar, byName);
      // A literal relative baseUrl means the slice calls this app's own route handlers.
      const baseQuery = unwrap(prop(call.getArguments()[0], 'baseQuery'));
      const base = Node.isCallExpression(baseQuery) ? evalStr(prop(baseQuery.getArguments()[0], 'baseUrl'), ':p') : null;
      const ownBase = base?.startsWith('/') ? base.replace(/\/$/, '') : null;
      for (const ep of endpointDefinitions(prop(call.getArguments()[0], 'endpoints'))) {
        const id = `${fileId(sf)}#${sliceVar.getName()}.${ep.name}`;
        const urls = ep.def ? urlsOf(ep.def) : [];
        ctx.node(id, { kind: 'endpoint', label: ep.name, parent: fileId(sf), slice: sliceVar.getName(), requests: urls.map((u) => `${u.method} ${u.url}`) });
        byName.set(ep.name, id);
        if (!urls.length) ctx.warn('endpoint-url-not-derived', `${sliceVar.getName()}.${ep.name} at ${ctx.rel(sf.getFilePath())}:${ep.line}`);
        for (const u of urls) ctx.calls.push({ from: id, app: app.id, method: u.method, url: (ownBase ?? '') + u.url, rtk: true, self: !!ownBase });
      }
    }
  }

  const hooks = new Map();
  for (const sf of project.getSourceFiles()) {
    for (const vd of sf.getVariableDeclarations()) {
      const slice = endpointsBySlice.get(declOf(vd.getInitializer()));
      if (!slice || !Node.isObjectBindingPattern(vd.getNameNode())) continue;
      for (const el of vd.getNameNode().getElements()) {
        const endpoint = slice.get(lowerFirst(HOOK.exec(el.getPropertyNameNode()?.getText() ?? el.getName())?.[1] ?? '-'));
        if (endpoint) hooks.set(el, endpoint);
      }
    }
  }
  const sliceNames = new Set([...endpointsBySlice.keys()].map((v) => v.getName()));
  for (const sf of project.getSourceFiles()) {
    const used = (endpoint) => endpoint && ctx.edge(fileId(sf), endpoint, 'uses');
    for (const imp of sf.getImportDeclarations()) for (const spec of imp.getNamedImports()) used(hooks.get(declOf(spec.getNameNode())));
    for (const access of sf.getDescendantsOfKind(SyntaxKind.PropertyAccessExpression)) {
      const target = access.getExpression();
      if (!Node.isIdentifier(target) || !sliceNames.has(target.getText())) continue;
      const slice = endpointsBySlice.get(declOf(target));
      const parent = access.getParent();
      if (!slice) continue;
      if (access.getName() === 'endpoints' && Node.isPropertyAccessExpression(parent)) used(slice.get(parent.getName()));
      else used(slice.get(lowerFirst(HOOK.exec(access.getName())?.[1] ?? '-')));
    }
  }

  // A page reaches every endpoint used anywhere in the files it imports, transitively.
  const out = new Map();
  for (const e of ctx.edges) if (e.from.startsWith(app.id + ':') && (e.kind === 'imports' || e.kind === 'uses')) out.set(e.from, [...(out.get(e.from) ?? []), e]);
  for (const [id, node] of ctx.nodes) {
    if (node.kind !== 'page' || !id.startsWith(app.id + ':')) continue;
    const seen = new Set([id]);
    const queue = [id];
    while (queue.length) {
      for (const e of out.get(queue.pop()) ?? []) {
        if (e.kind === 'uses' && !seen.has(e.to)) ctx.edge(id, e.to, 'reaches');
        if (!seen.has(e.to)) seen.add(e.to), e.kind === 'imports' && queue.push(e.to);
      }
    }
  }
  return ownerAt;
}

function* endpointDefinitions(endpointsFn) {
  const fn = unwrap(endpointsFn);
  if (!fn || !(Node.isArrowFunction(fn) || Node.isFunctionExpression(fn) || Node.isMethodDeclaration(fn))) return;
  const body = unwrap(Node.isArrowFunction(fn) && !Node.isBlock(fn.getBody()) ? fn.getBody()
    : fn.getBody().getDescendantsOfKind(SyntaxKind.ReturnStatement)[0]?.getExpression());
  if (!Node.isObjectLiteralExpression(body)) return;
  for (const p of body.getProperties()) {
    if (!Node.isPropertyAssignment(p)) continue;
    const call = unwrap(p.getInitializer());
    yield { name: p.getName(), def: Node.isCallExpression(call) ? call.getArguments()[0] : undefined, line: p.getStartLineNumber() };
  }
}

// Every request an endpoint can make: `url` in a returned or passed object, or a returned string.
function urlsOf(def) {
  const fn = (() => {
    const obj = unwrap(def);
    const member = Node.isObjectLiteralExpression(obj) && (obj.getProperty('query') ?? obj.getProperty('queryFn'));
    return Node.isPropertyAssignment(member) ? member.getInitializer() : member;
  })();
  if (!fn) return [];
  const found = [];
  const add = (urlNode, methodNode) => {
    const url = evalStr(urlNode, ':p');
    if (url && /^(\/|:p)/.test(url)) found.push({ url, method: (evalStr(methodNode) ?? 'GET').toUpperCase() });
  };
  for (const obj of [fn, ...fn.getDescendants()].filter((n) => Node.isObjectLiteralExpression(n) && n.getProperty('url'))) {
    add(prop(obj, 'url'), prop(obj, 'method'));
  }
  const returned = Node.isArrowFunction(fn) && !Node.isBlock(fn.getBody()) ? [fn.getBody()]
    : fn.getDescendantsOfKind(SyntaxKind.ReturnStatement).map((r) => r.getExpression());
  const calls = fn.getDescendantsOfKind(SyntaxKind.CallExpression).map((c) => c.getArguments()[0]);
  for (const expr of [...returned, ...calls]) if (expr && !Node.isObjectLiteralExpression(unwrap(expr))) add(expr);
  return found.filter((u, i) => found.findIndex((v) => v.url === u.url && v.method === u.method) === i);
}
