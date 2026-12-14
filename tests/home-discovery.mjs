import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { modules } from './sommelier-fixture.mjs';

let code = ts.transpileModule(readFileSync('lib/home-discovery.ts','utf8'), {
  compilerOptions: {target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.ES2022},
}).outputText;
for (const dep of modules) code = code.replaceAll("'./"+dep+"'", "'./"+dep+".mjs'");
writeFileSync('work/sommelier-tests/home-discovery.mjs', code);
const { breakdown, cellarStory, countryKey, inRegion, regions, missingWindow, tonightOptions } =
  await import('../work/sommelier-tests/home-discovery.mjs');
const { wineSchema } = await import('../work/sommelier-tests/domain.mjs');
const year = new Date().getFullYear();
function wine(id, extra = {}) {
  return { ...wineSchema.parse({name:'Test '+id, type:'Red', start:year-1, end:year+1, quantity:1, ...extra}), id };
}
const excluded = [
  wine('reserved',{protected:true}),wine('memory',{sentimental:true}),
  wine('gone',{quantity:0}),wine('past',{end:year-1}),wine('unknown',{end:null}),
  wine('young',{start:year+1,end:year+5}),
];
assert.deepEqual(tonightOptions(excluded,[]),[]);
assert.equal(missingWindow(excluded)?.id,'unknown');
assert.equal(missingWindow([wine('known'),wine('reserved',{start:null,protected:true}),
  wine('memory',{end:null,sentimental:true}),wine('gone',{start:null,quantity:0})]),undefined);
assert.equal(missingWindow([wine('first',{start:null,end:null})])?.id,'first');
assert.deepEqual(breakdown([]),[]);
const ready = [wine('A',{vintage:2019,quantity:3}),wine('B',{type:'White',vintage:2020}),wine('C',{end:year})];
const evidence = [{wineId:'B',average:4.5,tastings:1}];
const options = tonightOptions([...ready,...excluded],evidence);
assert.deepEqual(options.map(w=>w.id),['C','B','A']);
assert.deepEqual(breakdown(ready),[{type:'Red',count:4},{type:'White',count:1}]);
assert.equal(cellarStory(options,options[0],evidence,0).wine.id,'A');
assert.equal(cellarStory(options,options[0],evidence,1).title,'From your journal');
assert.equal(cellarStory([options[0]],options[0],evidence,0),undefined);
for (let i=0;i<12;i++) {
  const pick=options[i%options.length];
  const story=cellarStory(options,pick,[],i);
  assert.notEqual(story?.wine.id,pick.id);
  assert.notEqual(story?.title,'From your journal');
}
assert.equal(countryKey('U.S.A.'),countryKey('United States of America'));
assert.equal(countryKey('Unknown'),'');
const origins = {
  mendoza:['Valle de Uco, Mendoza','Argentina'], sonoma:['Russian River Valley','US'],
  sicily:['Sicilia','Italy'], 'finger-lakes':['Finger Lakes, New York','United States'],
  rhone:['Vallée du Rhône','France'], lodi:['Lodi, California','USA'],
  veneto:['Valpolicella','Italia'], tuscany:['Toscana','Italy'],
};
assert.equal(regions.length,Object.keys(origins).length);
for (const [id,[region,country]] of Object.entries(origins)) {
  const match = regions.filter(r=>inRegion(wine(id,{region,country}),r));
  assert.deepEqual(match.map(r=>r.id),[id]);
  assert(!inRegion(wine(id,{region,country:'Portugal'}),match[0]));
  assert(!inRegion(wine(id,{region,country,quantity:0}),match[0]));
  assert(!inRegion(wine(id,{country}),match[0]));
  const asset = id === 'tuscany' ? 'vineyard-dusk' : 'regions/'+id;
  assert.equal(readFileSync('public/art/'+asset+'.webp').toString('ascii',8,12),'WEBP');
}
console.log('Home discovery checks passed');
