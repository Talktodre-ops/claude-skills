#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Node, SyntaxKind, ts } from 'ts-morph';
import { countLines, evalStr, isTest, openProject, prop, resolveSpec, walk } from './lib/ts.mjs';
import { matchCalls } from './lib/routes.mjs';
import { findBootstrap, nest } from './adapters/nest.mjs';
import { files, next } from './adapters/next.mjs';
import { buildViewer } from './viewer/build.mjs';

const { values: args } = parseArgs({ options: { root: { type: 'string' }, out: { type: 'string' } } });
if (!args.root || !args.out) {
  console.error('usage: node map.mjs --root <folder of repos, or one repo> --out <output folder>');
  process.exit(1);
}
const root = path.resolve(args.root);
const outDir = path.resolve(args.out);

const STORES = {
  postgres: /^(typeorm|@nestjs\/typeorm|pg|postgres|@prisma\/client|drizzle-orm|kysely)$/,
  valkey: /^(ioredis|iovalkey|redis|bullmq|bull|@nestjs\/bullmq|@nestjs\/bull|@keyv\/redis|@upstash\/redis)$/,
  s3: /^(@aws-sdk\/client-s3|@aws-sdk\/lib-storage|@aws-sdk\/s3-request-presigner)$/,
};
// Infra resources that provision a store the apps use.
const PROVISIONS = { postgres: /^aws_(db_instance|rds_cluster)$/, valkey: /^aws_elasticache_/, s3: /^aws_s3_bucket$/ };
const HTTP_CALLS = new Set(['fetch', 'get', 'post', 'put', 'patch', 'delete', 'head', 'request']);
const NOT_A_PLATFORM = /(^|\.)(localhost|example\.(com|org|net)|w3\.org)$|\.(local|invalid|test|example|internal)$|^[\d.]+$/;

const nodes = new Map();
const edges = [];
const edgeKeys = new Set();
const warnings = [];
const lineCache = new Map();
const ctx = {
  nodes, edges, routes: [], calls: [],
  rel: (file) => path.relative(root, file),
  node(id, data) {
    const node = Object.assign(nodes.get(id) ?? { id }, data);
    nodes.set(id, node);
    return node;
  },
  edge(from, to, kind, extra) {
    const key = `${from}>${to}>${kind}`;
    if (from === to || edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ from, to, kind, ...extra });
  },
  warn: (category, detail) => warnings.push({ category, detail }),
  lines(file) {
    if (!lineCache.has(file)) lineCache.set(file, isTest(file) ? 0 : countLines(fs.readFileSync(file, 'utf8')));
    return lineCache.get(file);
  },
  queue: (name) => ctx.node(`queue:${name}`, { kind: 'queue', label: name, parent: 'store:valkey' }).id,
  table(app, name) {
    ctx.node(`db:${app.id}`, { kind: 'db', label: app.label, parent: 'store:postgres', group: true });
    return ctx.node(`table:${app.id}:${name}`, { kind: 'table', label: name, parent: `db:${app.id}` }).id;
  },
};

ctx.node('system', { kind: 'system', label: 'System' });
ctx.node('store:postgres', { kind: 'store', label: 'Postgres', parent: 'system' });
ctx.node('store:valkey', { kind: 'store', label: 'Valkey / Redis', parent: 'system' });
ctx.node('store:s3', { kind: 'store', label: 'S3', parent: 'system' });
ctx.node('external', { kind: 'external', label: 'External hosts', parent: 'system' });

for (const app of discover()) {
  const started = Date.now();
  const project = openProject(app.srcDir, app.tsconfig);
  ctx.specs = specCounter(app.repo, project.getCompilerOptions());
  const stack = app.stack = app.deps.next ? 'next' : findBootstrap(project) ? 'nest' : 'node';
  const sources = project.getSourceFiles();
  ctx.node(app.id, {
    kind: 'app', stack, label: app.label, parent: app.parent, file: ctx.rel(app.dir) || '.',
    mcp: Object.keys(app.deps).some((d) => d.startsWith('@modelcontextprotocol/')) || undefined,
    loc: sources.reduce((sum, sf) => sum + ctx.lines(sf.getFilePath()), 0), files: sources.length,
  });
  const ownerAt = { nest, next, node: files }[stack](app, project, ctx);
  for (const sf of sources) scan(sf, ownerAt, app);
  console.log(`${app.label}: ${stack}, ${sources.length} files, ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
matchCalls(ctx.calls, ctx.routes, ctx);

for (const id of ['store:postgres', 'store:valkey', 'store:s3', 'external']) {
  if (![...nodes.values()].some((n) => n.parent === id) && !edges.some((e) => e.to === id)) nodes.delete(id);
}
const kept = edges.filter((e) => nodes.has(e.from) && nodes.has(e.to));
for (const e of edges) if (!kept.includes(e)) ctx.warn('edge-to-missing-node', `${e.kind} ${e.from} -> ${e.to}`);
rollUpLines();

const count = (kind) => [...nodes.values()].filter((n) => n.kind === kind).length;
const endpoints = [...nodes.values()].filter((n) => n.kind === 'endpoint');
const classKinds = ['controller', 'provider', 'processor', 'entity', 'gateway', 'resolver', 'filter'];
const stats = {
  apps: count('app'), modules: count('module'),
  classes: [...nodes.values()].filter((n) => classKinds.includes(n.kind)).length,
  routes: ctx.routes.length, tables: count('table'), queues: count('queue'),
  crons: [...nodes.values()].reduce((sum, n) => sum + (n.schedules?.filter((s) => s.includes(': cron ')).length ?? 0), 0),
  intervals: [...nodes.values()].reduce((sum, n) => sum + (n.schedules?.filter((s) => !s.includes(': cron ')).length ?? 0), 0),
  endpoints: endpoints.length,
  endpointsMatched: endpoints.filter((n) => n.matches?.some((m) => m.confidence === 'exact' || m.confidence === 'param')).length,
  endpointsByConfidence: Object.groupBy(endpoints.flatMap((n) => n.matches ?? [{ confidence: 'no-url' }]), (m) => m.confidence),
  pages: count('page'), files: count('file') + count('page') + count('route') + count('layout'), hosts: count('host'),
  unused: [...nodes.values()].filter((n) => n.unused).length, warnings: warnings.length,
};
for (const [k, v] of Object.entries(stats.endpointsByConfidence)) stats.endpointsByConfidence[k] = v.length;

const graph = { generated: new Date().toISOString(), stats, nodes: [...nodes.values()], edges: kept, warnings };
fs.mkdirSync(outDir, { recursive: true });
const json = JSON.stringify(graph, (key, value) => (Array.isArray(value) && !value.length ? undefined : value));
fs.writeFileSync(path.join(outDir, 'graph.json'), json);
fs.writeFileSync(path.join(outDir, 'index.html'), await buildViewer(json));
fs.writeFileSync(path.join(outDir, 'warnings.txt'), formatWarnings());
console.log(JSON.stringify(stats, null, 2));

function discover() {
  const repos = fs.existsSync(path.join(root, 'package.json')) ? [root]
    : fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => path.join(root, d.name));
  const apps = [];
  for (const repo of repos) {
    const pkgFile = path.join(repo, 'package.json');
    if (!fs.existsSync(pkgFile)) {
      const tf = walk(repo, (f) => f.endsWith('.tf'));
      if (tf.length) infra(repo, tf);
      else ctx.warn('skipped-folder', `${ctx.rel(repo)}: no package.json and no .tf files`);
      continue;
    }
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    const globs = Array.isArray(pkg.workspaces) ? pkg.workspaces : pkg.workspaces?.packages ?? [];
    const dirs = [repo, ...globs.flatMap((glob) => expandWorkspace(repo, glob))];
    const found = dirs.filter((dir) => {
      const hasSrc = fs.existsSync(path.join(dir, 'src'));
      if (!hasSrc && dir !== repo) ctx.warn('skipped-workspace', `${ctx.rel(dir)}: no src folder`);
      return hasSrc;
    });
    if (!found.length) ctx.warn('skipped-folder', `${ctx.rel(repo)}: no src folder in the repo or its workspaces`);
    const repoId = found.length > 1 ? ctx.node(`repo:${ctx.rel(repo)}`, { kind: 'repo', label: path.basename(repo), parent: 'system', group: true }).id : 'system';
    for (const dir of found) {
      const own = dir === repo ? pkg : JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      apps.push({
        dir, repo, srcDir: path.join(dir, 'src'), parent: repoId,
        id: `app:${ctx.rel(dir) || path.basename(dir)}`, label: path.basename(dir),
        deps: { ...pkg.dependencies, ...pkg.devDependencies, ...own.dependencies, ...own.devDependencies },
        tsconfig: [path.join(dir, 'tsconfig.app.json'), path.join(dir, 'tsconfig.json'), path.join(repo, 'tsconfig.json')].find((f) => fs.existsSync(f)),
      });
    }
  }
  return apps;
}

function infra(repo, tf) {
  const resources = {};
  for (const f of tf) for (const [, type] of fs.readFileSync(f, 'utf8').matchAll(/^resource\s+"([\w-]+)"/gm)) resources[type] = (resources[type] ?? 0) + 1;
  const tofu = walk(repo, (f) => /\.(sh|ya?ml)$|Makefile$/.test(f)).some((f) => /\btofu\s+(init|plan|apply)\b/.test(fs.readFileSync(f, 'utf8')));
  const id = ctx.node(`infra:${ctx.rel(repo)}`, {
    kind: 'infra', tool: tofu ? 'opentofu' : 'terraform', label: path.basename(repo), parent: 'system', file: ctx.rel(repo),
    loc: tf.reduce((s, f) => s + ctx.lines(f), 0), resources,
  }).id;
  for (const [store, pattern] of Object.entries(PROVISIONS)) if (Object.keys(resources).some((t) => pattern.test(t))) ctx.edge(id, `store:${store}`, 'provisions');
}

function expandWorkspace(repo, glob) {
  if (!glob.includes('*')) return [path.join(repo, glob)];
  if (!glob.endsWith('/*') || glob.slice(0, -2).includes('*')) {
    ctx.warn('unsupported-workspace-glob', `${ctx.rel(repo)}: ${glob}`);
    return [];
  }
  const base = path.join(repo, glob.slice(0, -2));
  return fs.existsSync(base) ? fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(base, d.name)) : [];
}

// Spec files that import a source file, read with the compiler's own import scanner.
function specCounter(repo, options) {
  const counts = new Map();
  for (const spec of walk(repo, (f) => isTest(f))) {
    for (const { fileName } of ts.preProcessFile(fs.readFileSync(spec, 'utf8'), true, true).importedFiles) {
      const target = resolveSpec(fileName, spec, options);
      if (target && !target.includes(`${path.sep}node_modules${path.sep}`)) counts.set(target, (counts.get(target) ?? 0) + 1);
    }
  }
  return (file) => counts.get(file) ?? 0;
}

// Store clients, external hosts and outgoing HTTP calls, found the same way in every stack.
function scan(sf, ownerAt, app) {
  for (const imp of sf.getImportDeclarations()) {
    const spec = imp.getModuleSpecifierValue();
    for (const [store, pattern] of Object.entries(STORES)) {
      if (pattern.test(spec)) ctx.edge(ownerAt(imp), `store:${store}`, 'store', { label: spec });
    }
  }
  for (const kind of [SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral, SyntaxKind.TemplateHead]) {
    for (const literal of sf.getDescendantsOfKind(kind)) {
      const host = /^https?:\/\/([a-z0-9.-]+\.[a-z]{2,})(?=[/:?#]|$)/i.exec(literal.getLiteralText())?.[1].toLowerCase();
      if (!host || NOT_A_PLATFORM.test(host)) continue;
      const domain = registrableDomain(host);
      const node = ctx.node(`host:${domain}`, { kind: 'host', label: domain, parent: 'external' });
      node.hosts = [...new Set([...(node.hosts ?? []), host])];
      ctx.edge(ownerAt(literal), node.id, 'names-host');
    }
  }
  for (const call of sf.getDescendantsOfKind(SyntaxKind.CallExpression)) {
    const callee = call.getExpression();
    const name = Node.isIdentifier(callee) ? callee.getText() : Node.isPropertyAccessExpression(callee) ? callee.getName() : '';
    const [first, init, ...rest] = call.getArguments();
    if (!HTTP_CALLS.has(name) || !first || Node.isObjectLiteralExpression(first)) continue;
    // `app.get('/x', handler)` registers a route rather than calling one.
    if ([init, ...rest].some((a) => Node.isArrowFunction(a) || Node.isFunctionExpression(a))) continue;
    const url = evalStr(first, ':p');
    if (!url?.includes('/')) continue;
    const method = name === 'fetch' || name === 'request' ? evalStr(prop(init, 'method')) ?? 'GET' : name;
    // In a Next app a path with no base is same-origin: the app's own route handlers.
    ctx.calls.push({ from: ownerAt(call), app: app.id, method: method.toUpperCase(), url, self: app.stack === 'next' && url.startsWith('/') });
  }
}

function registrableDomain(host) {
  const labels = host.split('.');
  const take = labels.length > 2 && labels.at(-1).length === 2 && /^(co|com|net|org|gov|ac|edu)$/.test(labels.at(-2)) ? 3 : 2;
  return labels.slice(-take).join('.');
}

function rollUpLines() {
  const children = new Map();
  for (const n of nodes.values()) if (n.parent) children.set(n.parent, [...(children.get(n.parent) ?? []), n]);
  const total = (n) => {
    const sum = (children.get(n.id) ?? []).reduce((s, c) => s + total(c), 0);
    if (n.loc == null && sum) n.loc = sum;
    return n.loc ?? 0;
  };
  total(nodes.get('system'));
}

function formatWarnings() {
  const groups = Object.groupBy(warnings, (w) => w.category);
  const summary = Object.entries(groups).map(([c, list]) => `${String(list.length).padStart(6)}  ${c}`).join('\n');
  const detail = Object.entries(groups).map(([c, list]) => `## ${c} (${list.length})\n${list.map((w) => `- ${w.detail}`).join('\n')}`).join('\n\n');
  return `Generated ${graph.generated}\n\n${summary || 'No warnings.'}\n\n${detail}\n`;
}
