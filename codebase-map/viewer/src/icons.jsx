import {
  siAnthropic, siApple, siBluesky, siCloudflare, siCloudinary, siDeepseek, siDiscord, siGithub, siGoogle, siInstagram, siMailchimp,
  siMeta, siMistralai, siModelcontextprotocol, siNestjs, siNextdotjs, siNodedotjs, siOpentofu, siPaypal, siPinterest, siPostgresql,
  siPostman, siCaldotcom, siReddit, siRedis, siResend, siSentry, siShopify, siSnapchat, siStripe, siTelegram, siTerraform, siTiktok,
  siUnsplash, siX, siYoutube, siBrevo,
} from 'simple-icons';
import {
  AppWindow, Boxes, Braces, Cloud, Cog, Cpu, Database, FileCode2, Filter, Folder, GitBranch, Globe, Layers, LayoutGrid, LayoutTemplate, ListCollapse, Network,
  Package, RadioTower, Route, Send, Server, Table2,
} from 'lucide-react';

const SIMPLE = {
  postgres: siPostgresql, redis: siRedis, nest: siNestjs, next: siNextdotjs, node: siNodedotjs, mcp: siModelcontextprotocol,
  opentofu: siOpentofu, terraform: siTerraform, meta: siMeta, tiktok: siTiktok, x: siX, youtube: siYoutube, pinterest: siPinterest,
  snapchat: siSnapchat, reddit: siReddit, bluesky: siBluesky, telegram: siTelegram, discord: siDiscord, google: siGoogle, apple: siApple,
  stripe: siStripe, paypal: siPaypal, anthropic: siAnthropic, deepseek: siDeepseek, mistral: siMistralai, brevo: siBrevo,
  mailchimp: siMailchimp, resend: siResend, cloudflare: siCloudflare, cloudinary: siCloudinary, unsplash: siUnsplash, github: siGithub,
  sentry: siSentry, shopify: siShopify, calcom: siCaldotcom, postman: siPostman, instagram: siInstagram,
};

// Brands simple-icons no longer ships, drawn to the same 24 unit grid.
const DRAWN = {
  linkedin: (
    <svg viewBox="0 0 24 24" fill="#0A66C2"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" /></svg>
  ),
  openai: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x="8.6" y="2.6" width="6.8" height="11.2" rx="3.4" transform={`rotate(${a} 12 12)`} />)}
    </svg>
  ),
  microsoft: (
    <svg viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z" /><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" /><path fill="#00A4EF" d="M2 12.5h9.5V22H2z" /><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" /></svg>
  ),
  s3: (
    <svg viewBox="0 0 24 24"><path fill="#569A31" d="M3.5 5.5 5.6 19c.2 1.3 3 2.5 6.4 2.5s6.2-1.2 6.4-2.5l2.1-13.5c0 1.6-3.8 3-8.5 3s-8.5-1.4-8.5-3z" /><ellipse cx="12" cy="5.5" rx="8.5" ry="3" fill="#8CC152" /></svg>
  ),
};

const KIND_ICON = {
  module: Package, area: Boxes, folder: Folder, controller: Route, provider: Cog, processor: Cpu, entity: Braces, gateway: RadioTower,
  resolver: Network, filter: Filter, table: Table2, queue: Layers, file: FileCode2, page: AppWindow, route: Server, layout: LayoutTemplate,
  system: LayoutGrid, fold: ListCollapse, endpoint: Send, host: Globe, db: Database, repo: GitBranch, external: Globe, platform: Globe, store: Database, app: Server, infra: Cloud,
};
const TONE = {
  controller: 'http', route: 'http', endpoint: 'http', page: 'http', gateway: 'http',
  table: 'data', entity: 'data', db: 'data', store: 'data',
  queue: 'queue', processor: 'queue',
  host: 'ext', platform: 'ext', external: 'ext',
};

function brandOf(n) {
  if (n.kind === 'app') return n.stack === 'node' && n.mcp ? 'mcp' : n.stack;
  if (n.kind === 'infra') return n.tool;
  if (n.kind === 'store') return { 'store:postgres': 'postgres', 'store:valkey': 'redis', 'store:s3': 's3' }[n.id];
  if (n.kind === 'platform') return n.brand === 'aws' ? null : n.brand;
  return null;
}

// Very dark brand marks follow the text colour so they stay visible in the dark theme.
const dark = (hex) => parseInt(hex.slice(0, 2), 16) * 0.3 + parseInt(hex.slice(2, 4), 16) * 0.59 + parseInt(hex.slice(4, 6), 16) * 0.11 < 40;

export function NodeIcon({ n, size = 18 }) {
  const brand = brandOf(n);
  if (DRAWN[brand]) return <span className="glyph" style={{ width: size, height: size }}>{DRAWN[brand]}</span>;
  const si = SIMPLE[brand];
  if (si) return <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" fill={dark(si.hex) ? 'currentColor' : `#${si.hex}`}><path d={si.path} /></svg>;
  const Icon = n.brand === 'aws' ? Cloud : KIND_ICON[n.kind] ?? FileCode2;
  return <Icon size={size} strokeWidth={1.75} />;
}

export function IconTile({ n, size = 36 }) {
  return (
    <span className={`tile tone-${brandOf(n) ? 'brand' : TONE[n.kind] ?? 'code'}`} style={{ width: size, height: size }}>
      <NodeIcon n={n} size={Math.round(size * 0.52)} />
    </span>
  );
}
