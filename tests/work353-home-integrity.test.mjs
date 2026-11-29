/* WORK353/354: prevent repeated intake/search or detached service catalogs on fixed home. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=x=>readFile(new URL('../'+x,import.meta.url),'utf8');
test('WORK353 seven screens, single home search and collapsed legacy routes',async()=>{
 const html=await read('index.html');
 const home=html.split('<section data-screen="home">')[1]?.split('<section data-screen="customer">')[0];
 assert.ok(home);
 assert.equal((html.match(/<section data-screen=/g)||[]).length,7);
 assert.equal((home.match(/id="hySearch"/g)||[]).length,1);
 assert.equal((home.match(/id="hyQuery"/g)||[]).length,1);
 assert.equal((home.match(/id="service-categories"/g)||[]).length,1);
 assert.equal((home.match(/id="standalone-pages"/g)||[]).length,1);
 assert.match(home,/<details id="service-centers"/);
 assert.doesNotMatch(home,/id="work211-category"/);
 assert.doesNotMatch(home,/<h2>전체 서비스<\/h2>/);
 assert.equal((home.match(/<a href="\.\/(?:customer|worker|construction|repair-company)\.html"/g)||[]).length,4);
});
test('WORK354 actual displayed categories and service cards match unique labels',async()=>{
 const html=await read('index.html');
 const home=html.split('<section data-screen="home">')[1]?.split('<section data-screen="customer">')[0];
 const categories=home.match(/<div class="hy-category-grid">([\s\S]*?)<\/div>\s*<\/section>/)?.[1];
 const gallery=home.match(/<div class="hy-card-grid">([\s\S]*?)<\/div>\s*<\/section>/)?.[1];
 assert.ok(categories,'nine category buttons missing');
 assert.ok(gallery,'eight photo card items missing');
 const cats=[...categories.matchAll(/<button class="hy-category" data-cat="([^"]+)"/g)].map(x=>x[1]);
 const photos=[...gallery.matchAll(/<button class="hy-service-card" data-cat="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(cats.length,9);
 assert.equal(photos.length,8);
 assert.equal(new Set(cats).size,cats.length);
 assert.equal(new Set(photos).size,photos.length);
 assert.deepEqual(new Set(photos),new Set(cats.filter(x=>x!=='전문 기사')));
 const script=await read('work355-service-search.js');
 assert.match(script,/canonical=\[\.\.\.root\?\.querySelectorAll\('#service-categories \.hy-category\[data-cat\]'\)/);
});
test('WORK355 module loads before route script and keeps server connections blocked',async()=>{
 const html=await read('index.html'),release=await read('release.js'),search=await read('work355-service-search.js');
 const index=html.indexOf('work355-service-search.js'),route=html.indexOf('release.js');
 assert.ok(index>0&&route>index,'module must be initialized before route handlers');
 assert.match(release,/window\.JSBServiceSearch\?\.submit\(term\)/);
 assert.doesNotMatch(release,/openIntake\(card\?\.dataset\.cat\?\?''\)/);
 assert.match(html,/connect-src 'none'/);
 assert.doesNotMatch(search,/\b(?:fetch|XMLHttpRequest|sendBeacon)\s*\(/);
 assert.doesNotMatch(search,/\b(?:localStorage|sessionStorage|indexedDB)\b/);
});