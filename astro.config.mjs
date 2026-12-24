// @ts-check
import { defineConfig } from 'astro/config';

/**
 * In dev, Astro serves resized images from /_image with a one-year cache, and the URL does not change
 * when the source file is replaced, so the browser keeps showing the old picture. Here those responses
 * are made revalidating instead: the browser asks every time and gets the new file as soon as it changes.
 */
const freshDevImages = {
  name: 'fresh-dev-images',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    server.middlewares.use((/** @type {any} */ req, /** @type {any} */ res, /** @type {() => void} */ next) => {
      if (req.url?.startsWith('/_image')) {
        const set = res.setHeader.bind(res);
        res.setHeader = (/** @type {string} */ key, /** @type {any} */ value) => set(key, key.toLowerCase() === 'cache-control' ? 'no-cache' : value);
      }
      next();
    });
  },
};

export default defineConfig({
  site: 'https://aethelon.dzlabs.workers.dev',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  /**
   * Sharp's own defaults (AVIF 50, WebP 80) smear the painted detail of the art, worst at small sizes
   * like the 320px timeline cards. A `quality` set on a single picture still overrides these.
   */
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
      config: { avif: { quality: 75 }, webp: { quality: 86 } },
    },
  },
  vite: { plugins: [freshDevImages] },
});
