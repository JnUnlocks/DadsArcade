import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as {
  version: string;
};

/**
 * Lists every file a phone needs to play the whole arcade offline, for
 * src/core/offline.ts. Left out: Word Voltage's add-ons and old packs, which
 * are fetched only by those who need them, and pictures only a preview or a
 * shared link uses.
 */
const offlineList = {
  name: "offline-list",
  apply: "build" as const,
  closeBundle() {
    const files = [
      ...readdirSync("dist/assets").map((name) => `/assets/${name}`),
      "/crossword-words.txt",
      "/icon-192.png",
      "/favicon-48.png",
    ].map((url) => ({ url, size: statSync(`dist${url}`).size }));
    writeFileSync(`dist/offline-${pkg.version}.json`, JSON.stringify(files));
  },
};

/**
 * Moves the stylesheet from the head to the end of the body, so the setting-up
 * screen in index.html is painted without waiting for it. The app still starts
 * after it: a module runs once the page is parsed and its stylesheets are in.
 */
const paintFirst = {
  name: "paint-first",
  apply: "build" as const,
  transformIndexHtml: {
    order: "post" as const,
    handler(html: string) {
      const sheet = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\n?/);
      return sheet ? html.replace(sheet[0], "").replace("</body>", () => `${sheet[0].trim()}\n  </body>`) : html;
    },
  },
};

export default defineConfig({
  plugins: [offlineList, paintFirst],
  // Stamped into feedback reports so a bug can be tied to a build.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: "dist",
    target: "es2022",
    assetsInlineLimit: 8192,
  },
  server: {
    host: true, // expose on LAN so a real phone can hit the dev server
    port: 5173,
    // Run `npm run cf:dev` alongside `npm run dev` to get the real leaderboard
    // API behind the Vite dev server, with HMR still working on the game.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
});
