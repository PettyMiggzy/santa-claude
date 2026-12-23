import { defineConfig, loadEnv } from 'vite';
import { handleChat } from './server/santa.js';
import { handleSpeak } from './server/speak.js';
import { handleAuth, handleMe } from './server/routes.js';
import { handleClip } from './server/clip.js';
import { handleWish, handleWall } from './server/workshop.js';
import { handleBuildPage } from './server/wpage.js';
import { handleNice } from './server/nice.js';
import { handleHelper } from './server/helper.js';

const ROUTES = { '/api/chat': handleChat, '/api/speak': handleSpeak, '/api/auth': handleAuth, '/api/me': handleMe, '/api/clip': handleClip, '/api/wish': handleWish, '/api/wall': handleWall, '/api/w': handleBuildPage, '/api/nice': handleNice, '/api/helper': handleHelper };
import { nodeHandler } from './server/node-adapter.js';

// In `npm run dev`, serve /api/chat and /api/speak from the same handlers Vercel uses.
function santaApi(env) {
  return {
    name: 'santa-api',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const m = req.url.match(/^\/w\/([a-z2-9]{10})\/?(\?.*)?$/);
        if (m) req.url = `/api/w?id=${m[1]}`;
        const l = req.url.match(/^\/list(?:\/(\d+))?\/?(?:\?.*)?$/);
        if (l) req.url = l[1] ? `/api/nice?n=${l[1]}` : '/list.html';
        if (/^\/helper\/?(\?.*)?$/.test(req.url)) req.url = '/helper.html';
        next();
      });
      for (const [path, fn] of Object.entries(ROUTES)) server.middlewares.use(path, nodeHandler((req) => fn(req, env)));
    },
    configurePreviewServer(server) {
      for (const [path, fn] of Object.entries(ROUTES)) server.middlewares.use(path, nodeHandler((req) => fn(req, env)));
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env / .env.local (all keys, not only VITE_*) for the dev API only.
  // Nothing from here is exposed to the browser bundle.
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') };
  return {
    plugins: [santaApi(env)],
    build: { target: 'es2020', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', list: 'list.html', helper: 'helper.html' } } },
  };
});
