// Run from app after the frontend build. Stage only distribution files, never a live ledger.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,readdirSync,writeFileSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';

const tmp=mkdtempSync(join(tmpdir(),'jinshui-release-'));
const stage=join(tmp,'jinshui1952');
const out=resolve('../deliverables');
try {
  cpSync('dist',join(stage,'dist'),{recursive:true});
  const built=await build({
    entryPoints:['server/serve.mjs'],bundle:true,platform:'node',format:'esm',target:'node22',
    outfile:join(stage,'server/serve.mjs'),metafile:true,
    banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);"},
  });
  const packages=new Set(['three','react','react-dom','scheduler','echarts','zrender','tslib','lucide-react','tailwindcss']);
  for(const file of Object.keys(built.metafile.inputs)) {
    if(file.startsWith('node_modules/'))packages.add(file.split('/')[1]);
  }
  const notices=[];
  for(const name of packages) {
    const path=join('node_modules',name);
    const pkg=JSON.parse(readFileSync(join(path,'package.json'),'utf8'));
    const docs=readdirSync(path).filter(doc=>/^(?:license|notice|licence)(?:\.\w+)?$/i.test(doc));
    notices.push(name+' '+pkg.version+' · '+pkg.license+'\n'+docs.map(d=>readFileSync(join(path,d),'utf8')).join('\n'));
  }
  writeFileSync(join(stage,'THIRD-PARTY.txt'),notices.join('\n\n'));
  copyFileSync(join(out,'四区店铺与双端使用说明.md'),join(stage,'README.md'));
  writeFileSync(join(stage,'start.cmd'),'@echo off\r\ncd /d "%~dp0"\r\nnode server/serve.mjs\r\npause\r\n');
  writeFileSync(join(stage,'start.sh'),'#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec node server/serve.mjs\n',{mode:0o755});
  execFileSync('zip',['-q','-r','demo.zip','jinshui1952'],{cwd:tmp});
  copyFileSync(join(tmp,'demo.zip'),join(out,'郑州记忆-四区3D与双端演示包.zip'));
  copyFileSync('dist/index.html',join(out,'郑州记忆-四区店铺3D离线版.html'));
} finally {rmSync(tmp,{recursive:true,force:true});}
