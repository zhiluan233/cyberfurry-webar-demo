import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'public',
    assetsDir: 'assets/app',
    copyPublicDir: false,
    emptyOutDir: false,
    // Cache stable WebGL and avatar code independently of scene or UI edits.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/, priority: 3 },
            { name: 'three-webgl', test: /[\\/]three[\\/]build[\\/]/, priority: 2 },
            { name: 'avatar-tools', test: /[\\/]node_modules[\\/](?:@pixiv|three[\\/]examples)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
