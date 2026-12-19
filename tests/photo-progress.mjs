// Render with synthetic photo identifiers. No browser, camera or provider calls.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

await build({
  stdin:{contents:`
    export {default as ScanProgress, PhotoProgressDialog} from './app/scan-progress';
    export {default as Opening} from './app/cellar-opening';
  `,resolveDir:process.cwd()},
  platform:'node',format:'esm',packages:'external',bundle:true,jsx:'automatic',
  outfile:'work/tests/photo-progress.mjs'
});
const {ScanProgress,PhotoProgressDialog,Opening}=await import('../work/tests/photo-progress.mjs');
const stage='Reading labels…';
for(const count of [0,1,6]){
  const photos=Array.from({length:count},(_,i)=>'sample-'+i);
  const html=renderToStaticMarkup(createElement(ScanProgress,{photos,stage}));
  assert.equal((html.match(/class="scan-preview"/g)||[]).length,count);
  for(const key of photos)assert(html.includes('src="/api/photo/'+key+'"'));
  assert.match(html,/role="status"/);
  assert.match(html,/class="label-lens"/);
  assert(html.includes(stage));
  assert.doesNotMatch(html,/<(?:button|input|a)\b/);
}
const dialog=renderToStaticMarkup(createElement(PhotoProgressDialog,{title:'Bottle photo',stage}));
assert.match(dialog,/closedby="none"/i);
assert.doesNotMatch(dialog,/<button/);
for(const ready of [false,true]){
  const html=renderToStaticMarkup(createElement(Opening,{ready,setOpening:()=>{}}));
  assert(html.includes('poster="/brand/cellar-doors.webp"'));
  assert(!html.includes('.mp4'),'wait for the motion preference before requesting the film');
  assert.equal(html.includes('aria-label="Skip opening"'),ready);
  assert.equal(html.includes('role="status"'),!ready);
}
console.log('Passed photo previews, progress controls and opening fallback.');
