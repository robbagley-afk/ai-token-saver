import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuidanceService } from '../src/guidance.mjs';
const fixture = (revision = 'r1') => ({ updated:'2026-10-13', revision, rule:'Choose the cheapest suitable setting.', source:'https://example.org/', platforms:{ codex:[{task:'Mechanical text work',pick:'Example OpenAI Small low',upgrade:'Example OpenAI Large medium'},{task:'Research and reasoning',pick:'Example OpenAI Large high'}], local:[{pick:'PRIVATE MODEL'}] }, best_value:[{best:'PRIVATE MODEL'}] });
const response = data => new Response(JSON.stringify(data));
test('ChatGPT uses the OpenAI platform and never exposes private/cross-vendor fields', async()=>{
 const s=createGuidanceService({fetch:async()=>response(fixture()),sources:['https://example.org/guide.json']});
 const a=await s.getGuidance('chatgpt'); assert.equal(a.revision,'r1'); assert.equal(a.bullets.length,2); assert.equal(a.platform,'chatgpt'); assert.equal(a.source_url,'https://example.org/guide.json'); assert.ok(!JSON.stringify(a).includes('PRIVATE')); assert.equal(a.best_value,null);
});
test('fallback skips HTTP errors and invalid schemas, and stops on valid data',async()=>{
 let n=0; const s=createGuidanceService({sources:['https://a.test','https://b.test','https://c.test'],fetch:async()=>{n++;return n===1?new Response('',{status:503}):response(n===2?{revision:'bad'}:fixture());}});
 assert.equal((await s.getGuidance('codex')).source_url,'https://c.test'); assert.equal(n,3);
});
test('15-minute cache refresh changes revision without client reinstall',async()=>{
 let clock=0,n=0; const s=createGuidanceService({now:()=>clock,sources:['https://example.org'],fetch:async()=>response(fixture(`r${++n}`))});
 assert.equal((await s.getGuidance('codex')).revision,'r1'); clock=899999;assert.equal((await s.getGuidance('codex')).revision,'r1'); clock=900000; assert.equal((await s.getGuidance('codex')).revision,'r2');
 assert.deepEqual(await s.compareRevision('r2'),{current:'r2',changed:false}); assert.deepEqual(await s.compareRevision('r1'),{current:'r2',changed:true});
});
test('expired data is not silently served after all sources fail',async()=>{
 let clock=0,failed=false;const s=createGuidanceService({now:()=>clock,sources:['https://example.org'],fetch:async()=>{if(failed)throw Error('no');return response(fixture());}});
 await s.getGuidance('codex');clock=900001;failed=true;await assert.rejects(s.getGuidance('codex'),/unavailable/);
});
test('bootstrap is stable, snapshot cites current revision, category filtering is precise',async()=>{
 let clock=0,n=0;const s=createGuidanceService({now:()=>clock,sources:['https://example.org'],fetch:async()=>response(fixture(`r${++n}`))});
 const boot=await s.instructionBlock('codex','bootstrap'); assert.ok(boot.text.includes('AI Token Saver'));clock=900001; assert.equal((await s.instructionBlock('codex','bootstrap')).text,boot.text);
 const snapshot=await s.instructionBlock('codex','snapshot');assert.ok(snapshot.text.startsWith('Updated:'));assert.ok(snapshot.text.includes('Revision: r1'));assert.ok(snapshot.text.includes('https://example.org'));
 assert.equal((await s.getGuidance('codex','Mechanical text work')).bullets.length,1);
 await assert.rejects(s.getGuidance('local'));await assert.rejects(s.getGuidance('codex','unknown'));
});
test('concurrent cold requests share one fetch and malformed bullets fail closed',async()=>{
 let n=0;const s=createGuidanceService({sources:['https://example.org'],fetch:async()=>{n++;await new Promise(r=>setTimeout(r,10));return response(fixture());}});await Promise.all([s.getGuidance('codex'),s.getGuidance('chatgpt')]);assert.equal(n,1);
 const bad=fixture();bad.platforms.codex[0].pick={x:1};const b=createGuidanceService({sources:['https://example.org'],fetch:async()=>response(bad)});await assert.rejects(b.getGuidance('codex'),/unavailable/);
});
const multi = () => { const d=fixture(); d.platforms.claude=[{task:'Mechanical text work',pick:'Example Claude Small low'}]; d.platforms.antigravity=[{task:'Mechanical text work',pick:'Example Gemini Fast low'}]; d.platforms.grok=[{task:'Mechanical text work',pick:'Example Grok low'}]; return d; };
test('other vendors return their own picks, all returns every public platform, private rows stay excluded',async()=>{
 const s=createGuidanceService({fetch:async()=>response(multi()),sources:['https://example.org/guide.json']});
 const c=await s.getGuidance('claude');assert.equal(c.platform,'claude');assert.equal(c.bullets[0].pick,'Example Claude Small low');assert.ok(!JSON.stringify(c).includes('OpenAI'));
 assert.equal((await s.getGuidance('antigravity')).bullets[0].pick,'Example Gemini Fast low');assert.equal((await s.getGuidance('grok')).bullets[0].pick,'Example Grok low');
 const o=await s.getGuidance('codex');assert.ok(!/Claude|Gemini|Grok/.test(JSON.stringify(o)));
 const all=await s.getGuidance('all');assert.equal(all.platform,'all');assert.deepEqual(Object.keys(all.platforms).sort(),['antigravity','claude','codex','grok']);assert.equal(all.revision,'r1');assert.ok(!('bullets' in all));assert.ok(!JSON.stringify(all).includes('PRIVATE'));
 await assert.rejects(s.getGuidance('local'));await assert.rejects(s.getGuidance('all','Mechanical text work'));
 const snap=await s.instructionBlock('claude','snapshot');assert.ok(snap.text.includes('Example Claude Small low'));assert.ok(!snap.text.includes('OpenAI'));
 await assert.rejects(s.instructionBlock('all','snapshot'));assert.ok((await s.instructionBlock('all')).text.includes('AI Token Saver'));
});
test('a missing or malformed optional platform fails only that platform',async()=>{
 const d=multi();delete d.platforms.grok;d.platforms.claude[0].pick={x:1};const s=createGuidanceService({fetch:async()=>response(d),sources:['https://example.org']});
 await assert.rejects(s.getGuidance('grok'),/Unsupported platform/);await assert.rejects(s.getGuidance('claude'),/Unsupported platform/);
 assert.equal((await s.getGuidance('codex')).bullets.length,2);assert.deepEqual(Object.keys((await s.getGuidance('all')).platforms).sort(),['antigravity','codex']);
});
test('known_revision returns a short unchanged reply only when the Revision matches',async()=>{
 const s=createGuidanceService({fetch:async()=>response(fixture('r7')),sources:['https://example.org']});
 assert.deepEqual(await s.getGuidance('codex',undefined,'r7'),{revision:'r7',platform:'codex',unchanged:true});
 assert.equal((await s.getGuidance('codex',undefined,'r6')).bullets.length,2);
 assert.equal((await s.getGuidance('all',undefined,'r7','all')).unchanged,true);
 await assert.rejects(s.getGuidance('grok',undefined,'r7'));
});
test('known_revision shortcut requires held rows that cover the requested platform',async()=>{
 const d=fixture('r7');d.platforms.claude=[{task:'Mechanical text work',pick:'Example Claude Small low'}];
 const s=createGuidanceService({fetch:async()=>response(d),sources:['https://example.org']});
 // Codex rows at r7 do not answer a request for every vendor at r7.
 const all=await s.getGuidance('all',undefined,'r7','codex');assert.ok(!('unchanged' in all));assert.deepEqual(Object.keys(all.platforms).sort(),['claude','codex']);
 // An all request with no known_platform cannot prove coverage, so it gets the full table.
 assert.ok(!('unchanged' in await s.getGuidance('all',undefined,'r7')));
 // Rows for one vendor do not answer another vendor.
 assert.equal((await s.getGuidance('claude',undefined,'r7','codex')).bullets[0].pick,'Example Claude Small low');
 // chatgpt and codex share the OpenAI rows, and all covers any single platform.
 assert.equal((await s.getGuidance('chatgpt',undefined,'r7','codex')).unchanged,true);
 assert.equal((await s.getGuidance('claude',undefined,'r7','all')).unchanged,true);
 await assert.rejects(s.getGuidance('codex',undefined,'r7','local'));
});

test('terra_guidance reaches OpenAI and all requests only when valid', async()=>{
 const terra={heading:'When to use GPT-6.1 Terra',intro:'Intro.',items:['One.','Two.'],source:'https://example.org/s'};
 const mk=(extra)=>createGuidanceService({sources:['https://example.org/guide.json'],fetch:async()=>({ok:true,text:async()=>JSON.stringify({...fixture(),...extra})})});
 const s=mk({terra_guidance:terra});
 assert.deepEqual((await s.getGuidance('codex')).terra_guidance,terra);
 assert.deepEqual((await s.getGuidance('all')).terra_guidance,terra);
 assert.equal((await s.getGuidance('codex','Mechanical text work')).terra_guidance,undefined);
 assert.equal((await mk({terra_guidance:{heading:'x'}}).getGuidance('codex')).terra_guidance,undefined);
 assert.equal((await mk({}).getGuidance('codex')).terra_guidance,undefined);
});

test('per-task benchmark metadata reaches the tool and instruction snapshot', async () => {
 const data=fixture();
 const expected=[
  ['People, messages, money, records','AA-Omniscience','1.1','benchmark'],
  ['Agentic coding','Terminal-Bench','4.1','benchmark'],
  ['Documents from supplied facts','GDPval-AA','2.1','legacy AA v4.3.2'],
  ['Scripted relays and tool workflows','AutomationBench-AA',null,'AA v5.0.2 suite'],
  ['Computer use and browser work','AutomationBench-AA',null,'proxy for browser use'],
 ];
 data.platforms.codex=expected.map(([task,name,version,basis])=>({task,pick:'Example low',benchmark:{name,version,basis,ignored:'does not pass'}}));
 const service=createGuidanceService({sources:['https://example.org'],fetch:async()=>response(data)});
 for(const [task,name,version,basis] of expected){
  const result=await service.getGuidance('chatgpt',task);
  assert.deepEqual(result.bullets[0].benchmark,{name,version,basis});
 }
 const snapshot=await service.instructionBlock('chatgpt','snapshot');
 assert.match(snapshot.text,/AA-Omniscience 1\.1/);
 assert.match(snapshot.text,/AutomationBench-AA \(version unreported\); proxy for browser use/);
 assert.equal((await service.getGuidance('chatgpt',undefined,'r1','codex')).unchanged,true);
});

test('antigravity family text survives single-vendor, all-platform and cache refresh while excluding private/unrelated data', async()=>{
 const rev1Rows=[
  {task:'Small, clear coding fixes',pick:'Gemini 4 Argon high (fictional baseline v1)'},
  {task:'Agentic coding',pick:'Gemini 4 Argon high (fictional baseline v1)'}
 ];
 const rev2Rows=[
  {task:'Small, clear coding fixes',pick:'Gemini Helium high (fictional sample)',upgrade:'Compare with Gemini 4 Neon medium only after a failed check.'},
  {task:'Agentic coding',pick:'Gemini 4 Neon high (fictional sample)',upgrade:'Fictional baseline comparison shows Gemini 4 Neon medium below high.'},
  {task:'Research and reasoning',pick:'Gemini 4 Carbon high (fictional sample). Historical Argon high API redirects to Carbon at Carbon rates.'}
 ];
 const makeRev=(revision,antigravityRows)=>({
  updated:'2026-12-19',
  revision,
  rule:'Choose the cheapest suitable setting.',
  source:'https://example.org/fictional-guide.json',
  terra_guidance:{heading:'When to use Example Terra',intro:'OpenAI-only note.',items:['Example item.'],source:'https://example.org/terra'},
  best_value:[{best:'PRIVATE BEST VALUE'}],
  platforms:{
   codex:[{task:'Mechanical text work',pick:'Example OpenAI Small low',internal_note:'PRIVATE OPENAI NOTE'}],
   claude:[{task:'Mechanical text work',pick:'Example Claude Small low',internal_note:'PRIVATE CLAUDE NOTE'}],
   antigravity:antigravityRows.map(r=>({...r,internal_note:'PRIVATE ANTIGRAVITY NOTE'})),
   local:[{task:'Mechanical text work',pick:'PRIVATE LOCAL MODEL'}],
   internal:[{task:'Mechanical text work',pick:'PRIVATE INTERNAL VENDOR'}]
  }
 });
 let clock=0,fetches=0;
 const revs=[makeRev('rev-antigravity-1',rev1Rows),makeRev('rev-antigravity-2',rev2Rows)];
 const s=createGuidanceService({
  now:()=>clock,
  sources:['https://example.org/fictional-guide.json'],
  fetch:async()=>response(revs[Math.min(fetches++,revs.length-1)])
 });

 const initial=await s.getGuidance('antigravity');
 assert.equal(fetches,1);
 assert.equal(initial.revision,'rev-antigravity-1');
 assert.deepEqual(initial.bullets,rev1Rows);

 clock=899999;
 const stillCached=await s.getGuidance('antigravity');
 assert.equal(fetches,1);
 assert.equal(stillCached.revision,'rev-antigravity-1');
 assert.deepEqual(stillCached.bullets,rev1Rows);

 clock=900000;
 assert.deepEqual(await s.compareRevision('rev-antigravity-1'),{current:'rev-antigravity-2',changed:true});
 assert.equal(fetches,2);

 const ag=await s.getGuidance('antigravity');
 assert.equal(ag.revision,'rev-antigravity-2');
 assert.equal(ag.platform,'antigravity');
 assert.equal(ag.best_value,null);
 assert.equal(ag.terra_guidance,undefined);
 assert.deepEqual(ag.bullets,rev2Rows);
 assert.equal(ag.bullets[0].pick,'Gemini Helium high (fictional sample)');
 assert.equal(ag.bullets[1].pick,'Gemini 4 Neon high (fictional sample)');
 assert.ok(ag.bullets[0].upgrade.includes('Gemini 4 Neon medium'));
 assert.ok(ag.bullets[1].upgrade.includes('Gemini 4 Neon medium'));
 assert.ok(ag.bullets[2].pick.includes('Historical Argon high API redirects to Carbon at Carbon rates.'));
 const agJson=JSON.stringify(ag);
 assert.ok(!/PRIVATE|OpenAI|Claude|Terra|internal_note/.test(agJson));

 const filtered=await s.getGuidance('antigravity','Small, clear coding fixes');
 assert.deepEqual(filtered.bullets,[rev2Rows[0]]);

 const staleCaller=await s.getGuidance('antigravity',undefined,'rev-antigravity-1','antigravity');
 assert.equal(staleCaller.revision,'rev-antigravity-2');
 assert.deepEqual(staleCaller.bullets,rev2Rows);
 assert.deepEqual(await s.getGuidance('antigravity',undefined,'rev-antigravity-2','codex'),{...ag});
 assert.deepEqual(await s.getGuidance('antigravity',undefined,'rev-antigravity-2','antigravity'),{revision:'rev-antigravity-2',platform:'antigravity',unchanged:true});

 const all=await s.getGuidance('all');
 assert.equal(all.revision,'rev-antigravity-2');
 assert.equal(all.platform,'all');
 assert.deepEqual(Object.keys(all.platforms).sort(),['antigravity','claude','codex']);
 assert.deepEqual(all.platforms.antigravity,rev2Rows);
 assert.ok(!('bullets' in all));
 assert.ok(!('best_value' in all));
 const allJson=JSON.stringify(all);
 assert.ok(!/PRIVATE|internal_note/.test(allJson));
 assert.ok(!/Helium|Neon|Carbon|Argon/.test(JSON.stringify(all.platforms.codex)));
 assert.ok(!/Helium|Neon|Carbon|Argon/.test(JSON.stringify(all.platforms.claude)));

 const snap=await s.instructionBlock('antigravity','snapshot');
 assert.equal(snap.revision,'rev-antigravity-2');
 assert.ok(snap.text.includes('Gemini Helium high (fictional sample)'));
 assert.ok(snap.text.includes('Gemini 4 Neon high (fictional sample)'));
 assert.ok(snap.text.includes('Gemini 4 Neon medium'));
 assert.ok(snap.text.includes('Historical Argon high API redirects to Carbon at Carbon rates.'));
 assert.ok(!/PRIVATE|OpenAI|Claude|Terra/.test(snap.text));

 await assert.rejects(s.getGuidance('local'),/Unsupported platform/);
 await assert.rejects(s.getGuidance('internal'),/Unsupported platform/);
});
