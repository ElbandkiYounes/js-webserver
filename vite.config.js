const { defineConfig } = require('vite');

module.exports = defineConfig({
  base: '/assets/',
  publicDir: 'client/public',
  build: {
    outDir: 'public',
    emptyOutDir: true,
    rollupOptions: {
      input: 'client/src/main.js',
      output: {
        entryFileNames: 'bundle.js',
        assetFileNames: 'bundle[extname]',
      },
    },
  },
});
