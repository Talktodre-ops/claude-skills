import path from 'node:path';
import { Node, SyntaxKind } from 'ts-morph';
import { classOf, declOf, evalStr, flatten, packageOf, prop, unwrap } from '../lib/ts.mjs';

const HTTP_METHODS = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete', 'Options', 'Head', 'All']);
// Order matters: the first decorator found names the class's role.
const ROLES = {
  Controller: 'controller', Processor: 'processor', Entity: 'entity', ViewEntity: 'entity', ChildEntity: 'entity',
  WebSocketGateway: 'gateway', Resolver: 'resolver', Catch: 'filter', Injectable: 'provider',
};
const SELF_STARTING_ROLES = new Set(['controller', 'processor', 'gateway', 'resolver']);
const LIFECYCLE = new Set(['onModuleInit', 'onApplicationBootstrap', 'onModuleDestroy', 'beforeApplicationShutdown', 'onApplicationShutdown']);
const GLOBAL_TOKEN = /^APP_(GUARD|INTERCEPTOR|FILTER|PIPE)$/;

// TypeORM's default and snake naming strategies both derive a table name this way.
const snakeCase = (name) => name.replace(/([A-Z])([A-Z])([a-z])/g, '$1_$2$3').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const calleeIs = (node, text) => Node.isCallExpression(node) && node.getExpression().getText() === text;
const forwardRefTarget = (node) => {
  const fn = node.getArguments()[0];
  return Node.isArrowFunction(fn) ? fn.getBody() : fn;
};

export function findBootstrap(project) {
  for (const sf of project.getSourceFiles()) {
    if (!sf.getFullText().includes('NestFactory')) continue;
    const call = sf.getDescendantsOfKind(SyntaxKind.CallExpression)
      .find((c) => /^NestFactory\.create/.test(c.getExpression().getText()));
    if (call) return call;
  }
}

function routing(bootstrap, warn) {
  const calls = bootstrap.getSourceFile().getDescendantsOfKind(SyntaxKind.CallExpression);
  const method = (name) => calls.find((c) => Node.isPropertyAccessExpression(c.getExpression()) && c.getExpression().getName() === name);
  const prefixCall = method('setGlobalPrefix');
  if (prefixCall?.getArguments()[1]) warn('route-prefix-exclude-ignored', prefixCall.getText().slice(0, 120));
  const versioning = method('enableVersioning');
  const options = versioning?.getArguments()[0];
  const uri = versioning && (prop(options, 'type')?.getText() ?? 'URI').endsWith('URI');
  return {
    prefix: evalStr(prefixCall?.getArguments()[0]) ?? '',
    versionPrefix: uri ? evalStr(prop(options, 'prefix')) ?? 'v' : null,
    defaultVersion: uri ? evalStr(prop(options, 'defaultVersion')) : null,
  };
}

export function nest(app, project, ctx) {
  const bootstrap = findBootstrap(project);
  const cfg = routing(bootstrap, ctx.warn);
  const rootModule = classOf(bootstrap.getArguments()[0]);
  const idOf = (cls) => `${app.id}:${ctx.rel(cls.getSourceFile().getFilePath())}#${cls.getName()}`;
  const where = (node) => `${ctx.rel(node.getSourceFile().getFilePath())}:${node.getStartLineNumber()}`;
  const modules = new Map();
  const classes = new Map();
  const tokenImpl = new Map();
  const tables = new Map();

  for (const sf of project.getSourceFiles()) {
    for (const cls of sf.getClasses()) {
      const names = cls.getDecorators().map((d) => d.getName());
      if (names.includes('Module')) {
        modules.set(cls, { id: idOf(cls), dir: path.dirname(sf.getFilePath()), imports: [], members: [], features: [], queues: new Set(), libs: [], tokens: [] });
        continue;
      }
      const role = Object.keys(ROLES).find((d) => names.includes(d));
      if (role) classes.set(cls, { id: idOf(cls), role: ROLES[role], declaredIn: [] });
    }
  }

  const declare = (mod, cls, key, token) => {
    if (!classes.has(cls)) classes.set(cls, { id: idOf(cls), role: key === 'controllers' ? 'controller' : 'provider', declaredIn: [] });
    const info = classes.get(cls);
    if (!info.declaredIn.includes(mod)) info.declaredIn.push(mod);
    if (GLOBAL_TOKEN.test(token ?? '')) info.global = true;
    mod.members.push(cls);
  };

  function addImport(mod, el, how = '') {
    el = unwrap(el);
    if (calleeIs(el, 'forwardRef')) return addImport(mod, forwardRefTarget(el), 'forwardRef');
    let target = el;
    if (Node.isCallExpression(el) && Node.isPropertyAccessExpression(el.getExpression())) {
      const callee = el.getExpression();
      const owner = callee.getExpression().getText();
      const method = callee.getName();
      if (owner === 'TypeOrmModule' && method === 'forFeature') {
        for (const e of flatten(el.getArguments()[0])) {
          const entity = classOf(e);
          if (entity) mod.features.push(entity);
          else ctx.warn('unresolved-entity-in-forFeature', `${e.getText()} at ${where(e)}`);
        }
        return;
      }
      if (owner === 'BullModule' && method.startsWith('registerQueue')) {
        for (const options of el.getArguments()) {
          const name = evalStr(prop(options, 'name'));
          if (name) mod.queues.add(name);
          else ctx.warn('unresolved-queue-name', `${options.getText().slice(0, 80)} at ${where(options)}`);
        }
        return;
      }
      target = callee.getExpression();
      how = `${method}()`;
    }
    const cls = classOf(target);
    if (cls && modules.has(cls)) return mod.imports.push({ cls, how });
    if (packageOf(declOf(target))) return mod.libs.push(el.getText().replace(/\(([\s\S]*)\)$/, '()'));
    ctx.warn('unresolved-module-import', `${el.getText().slice(0, 80)} at ${where(el)}`);
  }

  function addProvider(mod, el, key) {
    el = unwrap(el);
    if (Node.isObjectLiteralExpression(el)) {
      const token = prop(el, 'provide');
      const alias = classOf(prop(el, 'useExisting'));
      const impl = classOf(prop(el, 'useClass')) ?? alias;
      const tokenClass = token && classOf(token);
      if (tokenClass && impl) tokenImpl.set(tokenClass, impl);
      // useExisting names a provider registered elsewhere, so it is an alias, not a registration.
      if (!impl || alias) return mod.tokens.push(token?.getText() ?? el.getText().slice(0, 40));
      return declare(mod, impl, key, token?.getText());
    }
    const decl = declOf(el);
    if (Node.isVariableDeclaration(decl) && Node.isObjectLiteralExpression(unwrap(decl.getInitializer()))) {
      return addProvider(mod, decl.getInitializer(), key);
    }
    const cls = classOf(el);
    if (cls) return declare(mod, cls, key);
    if (packageOf(decl)) return mod.libs.push(el.getText());
    ctx.warn('unresolved-provider', `${el.getText().slice(0, 80)} at ${where(el)}`);
  }

  for (const [cls, mod] of modules) {
    const meta = cls.getDecorator('Module').getArguments()[0];
    for (const el of flatten(prop(meta, 'imports'))) addImport(mod, el);
    for (const key of ['controllers', 'providers']) for (const el of flatten(prop(meta, key))) addProvider(mod, el, key);
    mod.exports = [...flatten(prop(meta, 'exports'))].map((e) => e.getText().replace(/\(([\s\S]*)\)$/, '()'));
    mod.global = !!cls.getDecorator('Global');
  }

  const modulesByDir = new Map();
  for (const [cls, mod] of modules) modulesByDir.set(mod.dir, [...(modulesByDir.get(mod.dir) ?? []), cls]);
  const fileOwner = new Map();
  for (const sf of project.getSourceFiles()) {
    const file = sf.getFilePath();
    for (let dir = path.dirname(file); dir.length >= app.srcDir.length; dir = path.dirname(dir)) {
      const candidates = modulesByDir.get(dir);
      if (!candidates) continue;
      // Several modules in one folder: the one registering a class from this file, else the closest file name.
      const owner = candidates.find((m) => modules.get(m).members.some((c) => c.getSourceFile() === sf))
        ?? candidates.toSorted((a, b) => sharedPrefix(b, file) - sharedPrefix(a, file))[0];
      fileOwner.set(file, modules.get(owner).id);
      break;
    }
    if (!fileOwner.has(file)) ctx.warn('file-outside-any-module', ctx.rel(file));
  }

  const areaOf = (dir) => path.relative(app.srcDir, dir).split(path.sep)[0] || '(root)';
  const incomingModules = new Set();
  for (const [cls, mod] of modules) {
    const area = `${app.id}:area:${areaOf(mod.dir)}`;
    ctx.node(area, { kind: 'area', label: areaOf(mod.dir), parent: app.id, group: true });
    ctx.node(mod.id, {
      kind: 'module', label: cls.getName(), parent: area, file: ctx.rel(cls.getSourceFile().getFilePath()), loc: 0,
      global: mod.global || undefined, libs: mod.libs, tokens: mod.tokens, exports: mod.exports,
    });
    for (const { cls: target, how } of mod.imports) {
      ctx.edge(mod.id, modules.get(target).id, 'imports', how && { label: how });
      incomingModules.add(target);
    }
    for (const entity of mod.features) ctx.edge(mod.id, tableOf(entity), 'registers');
    for (const queue of mod.queues) ctx.edge(mod.id, ctx.queue(queue), 'registers');
  }
  for (const sf of project.getSourceFiles()) {
    const owner = fileOwner.get(sf.getFilePath());
    if (owner) ctx.nodes.get(owner).loc += ctx.lines(sf.getFilePath());
  }
  for (const [cls, mod] of modules) if (!incomingModules.has(cls) && cls !== rootModule) ctx.nodes.get(mod.id).unused = true;

  function tableOf(entity) {
    if (tables.has(entity)) return tables.get(entity);
    const options = entity.getDecorator('Entity')?.getArguments()[0] ?? entity.getDecorator('ViewEntity')?.getArguments()[0];
    let name = Node.isObjectLiteralExpression(unwrap(options)) ? evalStr(prop(options, 'name')) : evalStr(options);
    if (entity.getDecorator('ChildEntity')) {
      const parent = entity.getBaseClass();
      if (parent) return tables.set(entity, tableOf(parent)).get(entity);
    }
    if (!name) {
      if (options && !Node.isObjectLiteralExpression(unwrap(options))) ctx.warn('unresolved-table-name', `${entity.getName()} at ${where(entity)}`);
      name = snakeCase(entity.getName());
    }
    const id = ctx.table(app, name);
    tables.set(entity, id);
    return id;
  }

  const referenced = new Set();
  for (const sf of project.getSourceFiles()) {
    const moduleFile = sf.getClasses().some((c) => modules.has(c));
    for (const imp of sf.getImportDeclarations()) {
      for (const spec of imp.getNamedImports()) {
        const target = declOf(spec.getNameNode());
        if (!classes.has(target) || referenced.has(target)) continue;
        if (!moduleFile || usedOutsideModuleMetadata(sf, spec.getAliasNode()?.getText() ?? spec.getName())) referenced.add(target);
      }
    }
  }

  for (const mod of modules.values()) ctx.nodes.get(mod.id).registers = [...new Set(mod.members.map((c) => classes.get(c).id))];
  for (const [cls, info] of classes) {
    const file = cls.getSourceFile().getFilePath();
    const ownerModule = info.declaredIn.find((m) => m.id === fileOwner.get(file)) ?? info.declaredIn[0];
    if (info.declaredIn.length > 1) ctx.warn('provider-registered-in-several-modules', `${cls.getName()} in ${info.declaredIn.map((m) => ctx.nodes.get(m.id).label).join(', ')}`);
    const node = ctx.node(info.id, {
      kind: info.role, label: cls.getName() ?? '(anonymous)', parent: ownerModule?.id ?? fileOwner.get(file),
      file: `${ctx.rel(file)}:${cls.getStartLineNumber()}`, loc: cls.getEndLineNumber() - cls.getStartLineNumber() + 1,
      specs: ctx.specs(file), deps: [], routes: [], schedules: [], listens: [],
    });
    info.active = SELF_STARTING_ROLES.has(info.role) || info.global;

    for (const param of constructorOf(cls)?.getParameters() ?? []) {
      const repo = param.getDecorator('InjectRepository');
      const queue = param.getDecorator('InjectQueue');
      if (repo) {
        const entity = classOf(repo.getArguments()[0]);
        node.deps.push(`Repository<${repo.getArguments()[0]?.getText()}>`);
        if (entity) ctx.edge(info.id, tableOf(entity), 'repository');
        else ctx.warn('unresolved-repository-entity', `${cls.getName()}: ${repo.getText()} at ${where(repo)}`);
        continue;
      }
      if (queue) {
        const name = evalStr(queue.getArguments()[0]);
        node.deps.push(`Queue(${name ?? queue.getArguments()[0]?.getText()})`);
        if (name) ctx.edge(info.id, ctx.queue(name), 'produces');
        else ctx.warn('unresolved-queue-name', `${cls.getName()}: ${queue.getText()} at ${where(queue)}`);
        continue;
      }
      let token = param.getDecorator('Inject')?.getArguments()[0] ?? param.getTypeNode();
      if (Node.isTypeReference(token)) token = token.getTypeName();
      if (calleeIs(token, 'forwardRef')) token = forwardRefTarget(token);
      node.deps.push(token?.getText() ?? param.getName());
      let target = token && classOf(token);
      target = tokenImpl.get(target) ?? target;
      if (target && classes.has(target)) ctx.edge(info.id, classes.get(target).id, 'injects');
      else if (target && !modules.has(target)) {
        ctx.warn('injects-unregistered-class', `${cls.getName()} needs ${target.getName()} (${where(param)})`);
      }
    }

    const processor = cls.getDecorator('Processor')?.getArguments()[0];
    if (processor) {
      const name = evalStr(Node.isObjectLiteralExpression(unwrap(processor)) ? prop(processor, 'name') : processor);
      if (name) ctx.edge(ctx.queue(name), info.id, 'consumes');
      else ctx.warn('unresolved-queue-name', `${cls.getName()}: ${processor.getText()} at ${where(processor)}`);
    }
    if (info.role === 'entity') {
      node.table = ctx.nodes.get(tableOf(cls)).label;
      ctx.edge(info.id, tableOf(cls), 'maps');
    }
    node.routes = routesOf(cls, cfg, ctx, where);
    for (const r of node.routes) ctx.routes.push({ ...r, app: app.id, owner: info.id });

    for (const method of cls.getMethods()) {
      if (LIFECYCLE.has(method.getName())) info.active = true;
      for (const d of method.getDecorators()) {
        const [first, second] = d.getArguments();
        const name = d.getName();
        if (name === 'Cron') node.schedules.push(`${method.getName()}: cron ${evalStr(first) ?? first?.getText()}`);
        else if (name === 'Interval' || name === 'Timeout') {
          node.schedules.push(`${method.getName()}: ${name.toLowerCase()} ${evalStr(second ?? first) ?? (second ?? first)?.getText()} ms`);
        } else if (name === 'OnEvent') node.listens.push(evalStr(first) ?? first?.getText());
        else continue;
        info.active = true;
      }
    }
  }
  const injected = new Set(ctx.edges.filter((e) => e.kind === 'injects').map((e) => e.to));
  for (const [cls, info] of classes) {
    if (!info.active && !referenced.has(cls) && !injected.has(info.id)) ctx.nodes.get(info.id).unused = true;
  }

  return (at) => {
    const cls = at.getFirstAncestorByKind(SyntaxKind.ClassDeclaration);
    return classes.get(cls)?.id ?? modules.get(cls)?.id ?? fileOwner.get(at.getSourceFile().getFilePath()) ?? app.id;
  };
}

function sharedPrefix(moduleClass, file) {
  const a = path.basename(moduleClass.getSourceFile().getFilePath());
  const b = path.basename(file);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i;
}

function constructorOf(cls) {
  for (let c = cls; c; c = c.getBaseClass()) {
    const ctor = c.getConstructors()[0];
    if (ctor) return ctor;
  }
}

function usedOutsideModuleMetadata(sf, name) {
  return sf.getDescendantsOfKind(SyntaxKind.Identifier).some((id) => id.getText() === name
    && !id.getFirstAncestorByKind(SyntaxKind.ImportDeclaration)
    && !id.getFirstAncestor((a) => Node.isDecorator(a) && a.getName() === 'Module'));
}

function routesOf(cls, cfg, ctx, where) {
  const ctrl = cls.getDecorator('Controller');
  if (!ctrl) return [];
  const arg = ctrl.getArguments()[0];
  const isObject = Node.isObjectLiteralExpression(unwrap(arg));
  const bases = paths(isObject ? prop(arg, 'path') : arg, ctx, where);
  const ctrlVersion = isObject ? prop(arg, 'version') : undefined;
  const routes = [];
  for (const method of cls.getMethods()) {
    for (const d of method.getDecorators()) {
      if (!HTTP_METHODS.has(d.getName())) continue;
      for (const version of versions(method.getDecorator('Version')?.getArguments()[0] ?? ctrlVersion, cfg)) {
        for (const base of bases) {
          for (const sub of paths(d.getArguments()[0], ctx, where)) {
            const local = join(base, sub);
            const full = join(cfg.prefix, version && cfg.versionPrefix + version, local);
            routes.push({ method: d.getName().toUpperCase(), path: full, local, handler: method.getName() });
          }
        }
      }
    }
  }
  return routes;
}

function paths(node, ctx, where) {
  if (!node) return [''];
  return [...flatten(node)].map((p) => {
    const value = evalStr(p);
    if (value == null) ctx.warn('unresolved-route-path', `${p.getText()} at ${where(p)}`);
    return value ?? ':unresolved';
  });
}

function versions(node, cfg) {
  if (cfg.versionPrefix == null) return [null];
  if (!node) return [cfg.defaultVersion];
  return [...flatten(node)].map((v) => (v.getText().includes('VERSION_NEUTRAL') ? null : evalStr(v)));
}

const join = (...parts) => '/' + parts.filter(Boolean).map((p) => p.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
