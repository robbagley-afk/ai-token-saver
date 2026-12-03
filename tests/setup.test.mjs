import test from 'node:test';import assert from 'node:assert/strict';
import {buildSetupPrompt} from '../src/setup.mjs';
import {createGuidanceService} from '../src/guidance.mjs';
test('ChatGPT, Codex and Claude start locally when selected and preserve the remaining user order',()=>{
 const choices=['grok','claude','codex','chatgpt','codex'];
 for(const currentPlatform of ['chatgpt','codex','claude']){
  const actual=buildSetupPrompt({platforms:choices,currentPlatform,revision:'r9'});
  assert.equal(actual.runner,currentPlatform);
  assert.deepEqual(actual.order,[currentPlatform,...[...new Set(choices)].filter(p=>p!==currentPlatform)]);
  assert.equal(actual.setup_protocol,'ats-setup-v2');
  assert.match(actual.prompt,/Hand off only to the next unfinished selected app in the saved order/);
 }
 const excluded=buildSetupPrompt({platforms:['grok','chatgpt'],currentPlatform:'claude',revision:'r9'});
 assert.equal(excluded.runner,'grok');
 const withoutHost=buildSetupPrompt({platforms:['chatgpt','claude'],revision:'r9'});
 assert.equal(withoutHost.runner,'chatgpt');
 assert.throws(()=>buildSetupPrompt({platforms:['claude'],currentPlatform:'local',revision:'r9'}));
});
test('prompt carries schedule, single-task rule, markers, baseline and the cascade handoff',()=>{
 const {prompt}=buildSetupPrompt({platforms:['codex','claude','codex'],revision:'r9'});
 for(const s of ['Platforms to set up: Codex, Claude','Done so far: none','Baseline Revision: r9','Verify the snapshot Revision matches get_guidance','Keep the last verified block','every two weeks','1:00 PM','verify the diff and readback','Never type, request or store passwords','For other account settings, use an interactive signed-in session','only one','<!-- model-guidance:start -->','<!-- model-guidance:end -->','handoff','AI Token Saver guidance refresh','https://ai-token-saver.vercel.app/mcp'])assert.ok(prompt.includes(s),s);
 assert.ok(!/LM Studio|Gemma|Coding Helper|localhost/i.test(prompt));assert.ok(prompt.length<8000);
});
test('a single platform gets no cascade and invalid input is rejected',()=>{
 const one=buildSetupPrompt({platforms:['chatgpt'],revision:'r9'});assert.equal(one.runner,'chatgpt');assert.ok(!one.prompt.includes('Platforms still to do'));assert.ok(one.prompt.includes('every two weeks'));for(const gone of ['first Tuesday of each month','Saturday at 10:00 PM','No scheduled run edits account settings','A scheduled run edits account settings only in an interactive session'])assert.ok(!one.prompt.includes(gone),gone);assert.equal(one.schedule,'Every two weeks, Tuesday at 1:00 PM local time');
 for(const bad of [[],['all'],['local'],['claude','nope'],'claude',null])assert.throws(()=>buildSetupPrompt({platforms:bad,revision:'r9'}));
 assert.throws(()=>buildSetupPrompt({platforms:['claude'],revision:''}));
});
test('service fills the baseline from the live Revision',async()=>{
 const s=createGuidanceService({sources:['https://example.org'],fetch:async()=>new Response(JSON.stringify({updated:'2026-10-13',revision:'live-r3',rule:'x',platforms:{codex:[{task:'t',pick:'p'}]}}))});
 const r=await s.setupPrompt(['chatgpt','codex'],'codex');assert.equal(r.revision,'live-r3');assert.equal(r.runner,'codex');assert.ok(r.prompt.includes('Baseline Revision: live-r3'));
});

test('ChatGPT setup uses the approved Edge extension first and reuses it for refresh',()=>{
 const {prompt}=buildSetupPrompt({platforms:['chatgpt'],revision:'r9'});
 const firstStep='GPT-6.1 Terra or the newest Terra shown, at Low (Light in Work), then Ask for Approval > Approve for me where offered.';
 const consent='Then ask permission before installing the official ChatGPT browser extension.';
 assert.ok(prompt.includes(firstStep+' When you have finished this step, type "go". '+consent));
 for(const text of ['ask permission before installing','Prefer installed Edge','On Mac without Edge','download Edge from Microsoft','installed Chrome only when Edge is unavailable','The user signs in.','Browser version alone never blocks setup','chatgpt.com Settings > Personalization > Custom Instructions','same approved extension profile','pending update','If unchanged, exit']) assert.ok(prompt.includes(text),text);
 assert.ok(!buildSetupPrompt({platforms:['claude'],revision:'r9'}).prompt.includes('download Edge from Microsoft'));
});
