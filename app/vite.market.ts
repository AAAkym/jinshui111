import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, mkdirSync } from 'node:fs';

export default defineConfig({
  plugins: [react(), {
    name:'storefront-photos',
    closeBundle() {
      mkdirSync('dist/photos',{recursive:true});
      for(const id of ['aura','puzzle','book','childhood'])
        copyFileSync('src/scene/materials/'+id+'.jpg','dist/photos/'+id+'.jpg');
    }
  }],
  publicDir: 'market-public',
  build: {
    emptyOutDir:false, target:'es2020',
    rollupOptions:{input:['visitor.html','merchant.html']},
  }
});
