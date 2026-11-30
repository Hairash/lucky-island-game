import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: 'https://hairash.github.io',
  base: '/lucky-island-game',
  trailingSlash: 'always',
});
