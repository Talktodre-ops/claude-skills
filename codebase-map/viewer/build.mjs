import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained page: the viewer bundle and the graph inline, so it opens from disk.
export async function buildViewer(json) {
  const { output } = await build({
    root: fileURLToPath(new URL('.', import.meta.url)),
    configFile: false,
    logLevel: 'warn',
    plugins: [viteSingleFile()],
    build: {
      write: false,
      chunkSizeWarningLimit: 4096,
      rolldownOptions: { onwarn: (w, warn) => w.code !== 'MODULE_LEVEL_DIRECTIVE' && warn(w) },
    },
  });
  const html = output.find((f) => f.fileName === 'index.html').source;
  return html.replace('__GRAPH__', () => json.replace(/</g, '\\u003c'));
}
