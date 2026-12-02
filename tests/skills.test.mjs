import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildRetiredSkill,SOURCE,TARGET} from '../scripts/build-retired-skill.mjs';
const skills=[TARGET,SOURCE];
const manifests=['plugins/ai-token-saver/plugin.json','plugins/ai-token-saver-all/plugin.json','plugins/ai-token-saver-all/.claude-plugin/plugin.json'];
test('both skills carry the short template, pause, estimate, setup offer, sign-in and monthly refresh',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['Would you like help switching this chat to <model> at <effort>?','set and read back both values for this chat','Budget Choice: <platform> <model> <effort> (score <n>). Upgrade Choice:','[AI Model Value Map](https://robbagley-afk.github.io/model-value-map/)','Type "go" when the model and effort are selected.','Budget Choice: <platform> <model> <effort> / Upgrade Choice:','(estimate)','never the same model and effort as the Upgrade Choice','is not a task','Always give Budget Choice first','1432','Would you like me to use the in-app browser to update your instructions so they always recommend the most efficient AI model and effort?','Never type, request or store passwords, codes or tokens','<!-- model-guidance:start -->','<!-- model-guidance:end -->','Would you like me to set up a scheduled task so your instructions stay updated with the best model recommendations as new models are released?','AI Token Saver guidance refresh','1:00 PM local time on the first Tuesday of each month','A scheduled run edits account settings only in an interactive session where the user signs in.'])assert.ok(s.includes(need),`${f}: ${need}`);
 for(const gone of [/every two weeks,? Saturday/i,/Saturday (?:at )?10:00 PM/i,/never edits account settings/i,/Ensign|\bCES\b|ChatGPT Edu|LM Studio|Coding Helper|FERPA/i,/Best Choice/,/not listed/i])assert.ok(!gone.test(s),`${f}: ${gone}`);}});
test('one vendor stays within that vendor, the ChatGPT-only behavior of the retired edition',async()=>{const s=await readFile(SOURCE,'utf8');
 for(const need of ['When only one vendor is in scope, such as ChatGPT alone or ChatGPT with Codex, stay within that vendor. Make no platform comparison and no switch suggestion.','ChatGPT and Codex are one vendor, OpenAI, and share one list.','If they named none, assume only the current platform.','Never recommend a platform the user has not said they can use.','you may drop the platform name or name ChatGPT or Codex'])assert.ok(s.includes(need),need);});
test('switching rules: half the cost at project start, a third mid-project, phase plans for long projects, and always a stay option',async()=>{const s=await readFile(SOURCE,'utf8');
 for(const need of ['**Start of a project.**','costs at most half as much','**Long multi-phase project.**','Phase plan: 1. <phase> on <platform> <model> <effort>. 2. <phase> on <platform> <model> <effort>. <n> handoff(s).','Never split a short task.','at least halves that phase\'s cost at a score no more than 5 points lower','Meeting the score bar alone never justifies a switch.','just before the "go" line, never between phases','**Mid-project.**','costs at most a third as much','"Or stay on <current platform>: <model> <effort> (score <n>)."','put the stay line from section 2 before the "go" line','favor the platform the user is on when the difference is small','Never put restricted data in a handoff'])assert.ok(s.includes(need),need);
 assert.ok(s.indexOf('## 2. Choose the platform')<s.indexOf('## 3. Answer short'));});
test('live-test fixes 2026-10-17: same-platform budget, honest no-cheaper line, conditional mid-project switch, host-aware setup offer',async()=>{const s=await readFile(SOURCE,'utf8');
 for(const need of ['turning thinking off does not make a different setting','Pick it on the recommendation\'s platform, so it never suggests a switch section 2 rejected.','"Budget Choice: <platform> <model> <effort> (lowest suitable setting). Upgrade Choice: none justified."','When the user has not said how much work remains, recommend the current platform','Never lead with a switch you have not confirmed qualifies.','placed before the "go" line','In a terminal host such as Claude Code or Codex CLI, offer instead: "Would you like me to update your instructions so they always recommend the most efficient AI model and effort?"'])assert.ok(s.includes(need),need);
 assert.ok(!s.includes('never a note that one is missing'),'old no-note rule conflicts with the honest no-cheaper line');});
test('retired edition is the multiplatform skill plus a retirement notice, and is regenerated',async()=>{
 const src=await readFile(SOURCE,'utf8'),stub=await readFile(TARGET,'utf8');
 assert.equal(stub,buildRetiredSkill(src),'run node scripts/build-retired-skill.mjs');
 assert.match(stub,/^---\nname: model-guidance\n/);assert.ok(stub.includes('give no recommendation and no notice of your own'));assert.ok(!stub.includes('works as before'));assert.equal(buildRetiredSkill(src.replaceAll('\n','\r\n')),stub);assert.throws(()=>buildRetiredSkill('no header\r\n'),/Unexpected/);assert.ok(stub.includes('https://github.com/robbagley-afk/ai-token-saver'));
 assert.ok(stub.endsWith(src.slice(src.indexOf('Give model guidance.'))));});
test('every manifest carries the release version and the retired edition says so',async()=>{for(const f of manifests)assert.equal(JSON.parse(await readFile(f,'utf8')).version,'0.5.15',f);
 const stub=JSON.parse(await readFile(manifests[0],'utf8'));assert.match(stub.extensions['com.openai'].interface.displayName,/retired/);assert.match(stub.description,/^Retired\./);
 assert.equal(JSON.parse(await readFile(manifests[1],'utf8')).extensions['com.openai'].interface.displayName,'AI Token Saver');});
test('marketplaces list the multiplatform plugin first and Claude lists only it',async()=>{
 const codex=JSON.parse(await readFile('.agents/plugins/marketplace.json','utf8')),claude=JSON.parse(await readFile('.claude-plugin/marketplace.json','utf8'));
 assert.deepEqual(codex.plugins.map(p=>p.name),['ai-token-saver-all','ai-token-saver']);assert.deepEqual(claude.plugins.map(p=>p.name),['ai-token-saver-all']);});
test('homepage carries the one install prompt verbatim and no retired-edition prompt',async()=>{
 const page=await readFile('public/index.html','utf8'),prompt=(await readFile('install/all-platforms.md','utf8')).trimEnd();
 const pre=page.match(/<pre id="p-all">([\s\S]*?)<\/pre>/)[1].replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
 assert.equal(pre,prompt);assert.ok(!page.includes('p-oa'));assert.ok(!/Saturday|every two weeks/.test(page));});
test('0.5.1 setup: missing-marker handling, no account question, Claude Account path',async()=>{const s=await readFile(SOURCE,'utf8');
 for(const need of ['"Your instructions already have an AI model and effort section. Replace it with the AI Token Saver block? Everything else stays as it is."','Do not ask which account or address to use first','If there is no such section, add the marked block at the end without asking.','claude.ai > Settings > Account > Instructions for Claude'])assert.ok(s.includes(need),need);
 assert.ok(!s.includes('Settings > General > instructions for Claude'));assert.ok(!/Institution accounts|@byu|@ensign/.test(s));});
test('0.5.2 setup model: host browser-work pick before setup, "go" to start, step-up on a failed check',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['**Setup model.**','"Recommended: <model> <effort>. Select it in the model picker, then type "go"."','"Computer use and browser work" pick','Start setup only when the user replies "go"','the "Computer use and browser work" upgrade, or when that row lists none, the "Scripted relays and tool workflows" pick','Never switch the model yourself.','A scheduled refresh run skips this step.','After "go", call `get_setup_prompt`'])assert.ok(s.includes(need),`${f}: ${need}`);
 assert.ok(s.indexOf('**Setup model.**')<s.indexOf('After "go", call `get_setup_prompt`'),`${f}: setup model comes before get_setup_prompt`);
 const setup=s.split('**Setup model.**')[1].split('##')[0];assert.ok(setup.includes('For initial setup in ChatGPT, use GPT-6 Luna High'),`${f}: validated initial setup setting`);}});
test('0.5.2 live-test fixes: ChatGPT Work mode is the ChatGPT runner, setup-model line stands alone',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['Inside the ChatGPT app, in Chat or Work mode, you are the ChatGPT runner, even when the host also calls itself Codex.','Add nothing else: no reason, score, source or Revision.'])assert.ok(s.includes(need),`${f}: ${need}`);}});
test('0.5.3 one question per reply: offer alone, then platforms question alone, then setup model',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['Ask one question per reply','**Platforms question.**','"Which AI apps do you use: ChatGPT, Codex, Claude, Gemini/Antigravity or Grok?" Ask nothing else in that reply'])assert.ok(s.includes(need),`${f}: ${need}`);
 assert.ok(s.indexOf('**Platforms question.**')<s.indexOf('**Setup model.**'),`${f}: platforms before setup model`);}});
test('0.5.3 sign-in uses "go" and no page opens before "go"',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['then type "go" when you\'re ready." Wait for "go".','Do not open any page or browser, or start any setup step, until then.'])assert.ok(s.includes(need),`${f}: ${need}`);
 assert.ok(!s.includes('say they are signed in'),`${f}: old sign-in wording`);assert.ok(s.includes('never close it. If it closed, reopen the page'),f);assert.ok(s.includes('If that\'s the account to update, type "go".'),f);}});
test('scheduled refresh uses independently qualified Sol Light',async()=>{for(const f of skills){const s=await readFile(f,'utf8');assert.ok(s.includes('For ChatGPT scheduled refreshes, use GPT-6.1 Sol Light'),f);}});
test('0.5.7 advice scope: office commands, handoffs, continuations and scheduled runs get no recommendation; retrieval limits never block task tools',async()=>{for(const f of skills){const s=await readFile(f,'utf8');
 for(const need of ['**When to advise.**','a startup phrase such as "Let\'s go"','continuing work the user already approved, and scheduled or automated runs','Instructions the user wrote for those commands take priority','they never block tools the user\'s own task needs'])assert.ok(s.includes(need),`${f}: ${need}`);}});

test('setup ends with the plugin cleanup offer',async()=>{const s=await readFile('plugins/ai-token-saver-all/skills/model-guidance-all/SKILL.md','utf8');const i=s.indexOf('## 6. Offer a plugin cleanup');assert.ok(i>s.indexOf('## 5. Offer the scheduled refresh'));assert.ok(i<s.indexOf('## Boundary'));for(const t of['on every conversation turn','Never recommend turning off AI Token Saver','A scheduled refresh run skips this section','plugins <n> TURNED OFF, KEPT or SKIPPED'])assert.ok(s.includes(t),t);});

test('the bootstrap and active skill make task reliability the starting requirement',async()=>{
 const {BOOTSTRAP}=await import('../src/instructions.mjs');
 const skill=await readFile(SOURCE,'utf8');
 for(const text of [BOOTSTRAP,skill]){
  assert.ok(text.includes('lowest-cost eligible setting that meets the task’s reliability needs'));
  assert.ok(!text.includes('scores more than 10 points lower'));
 }
 assert.ok(skill.indexOf('Establish the minimum reliability')<skill.indexOf('Use five benchmark points'));
 assert.ok(skill.includes('same task benchmark, version and scale'));
 assert.ok(skill.includes('five benchmark points per doubling of benchmark cost as a soft default'));
});
