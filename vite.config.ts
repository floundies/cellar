import {defineConfig} from 'vite';

// Only the Worker serves HTTP. Do not serve the source tree as a website.
export default defineConfig({
  plugins: [{name:'worker-only', configureServer(){throw Error('Use npm start to run Cellar behind owner sign-in.')},
    configurePreviewServer(){throw Error('Use npm start to run the Worker.')}}],
  envDir:false,
  build:{outDir:'dist/client',sourcemap:false}
});
