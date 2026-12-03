// Builds the one setup prompt a user pastes to install the instruction block and the refresh task on each platform.
import {lesson} from './lessons.mjs';
// Order is "most able to change the other platforms on the same computer" first: agents with a shell and desktop control, then chat-only apps.
export const RUNNER_ORDER=Object.freeze(['claude','codex','antigravity','chatgpt','grok']);
const NAMES={claude:'Claude',codex:'Codex',antigravity:'Gemini or Antigravity',chatgpt:'ChatGPT',grok:'Grok'};
const SURFACES={
 claude:'claude.ai > Settings > General > instructions for Claude. Claude Code file ~/.claude/CLAUDE.md.',
 codex:'File ~/.codex/AGENTS.md (Windows %USERPROFILE%\\.codex\\AGENTS.md).',
 antigravity:'Gemini CLI or Antigravity file ~/.gemini/GEMINI.md, or the global rules file that client documents. Gemini app: Settings, saved info.',
 chatgpt:'Settings > Personalization > Custom instructions.',
 grok:'Settings, custom instructions.'
};
export const TASK_NAME='AI Token Saver guidance refresh';
export function buildSetupPrompt({platforms,revision}){
 if(!Array.isArray(platforms)||!platforms.length||platforms.length>10||!platforms.every(p=>RUNNER_ORDER.includes(p)))throw Error('Unsupported platform list');
 if(typeof revision!=='string'||!revision.trim()||revision.length>128)throw Error('Invalid Revision');
 const order=RUNNER_ORDER.filter(p=>platforms.includes(p)),runner=order[0],many=order.length>1;
 const prompt=`AI Token Saver setup.
## Installation goal

Before setup, activate: "Verify all accepted installation steps per platform, excluding explicit user declines."

Use a native goal tool; else if Codex/Claude Code/Antigravity exposes /goal, ask the user to submit /goal with this condition; verify active status before proceeding. Text/shell does not activate /goal. Reuse its goal; preserve unrelated goals. Check other hosts. If unavailable/declined, disclose no auto-continuation; use the checklist.

Track per platform: plugin discovery, accepted dependencies/connections, instructions/readback, schedule/readback, optional checks. Status: pending, in progress, verified with evidence, explicitly declined, or blocked. Offer optional steps. Silence, failure and handoff never mean declined or done.

Continue authorized steps; respect sign-in, permission and safety gates and user stops. Keep blocked work pending; do independent steps. No background monitor. Each turn/host handoff carries the goal, checklist, evidence, declines and next action. Do not repeat verified/declined steps unless reopened. Complete the goal/installation only after auditing all platforms: accepted steps verified, optional offers resolved, no pending/blocked work. Else report incomplete and next action.

Platforms to set up: ${order.map(p=>NAMES[p]).join(', ')}
Done so far: none
Baseline Revision: ${revision}
Guidance server (read-only, no authentication): https://ai-token-saver.vercel.app/mcp

Run this in ${NAMES[runner]}${many?', the preferred runner. Another listed app must finish its own platform and use the step 4 handoff':''}. If you are not a listed app, say so and stop.

Show each step's lesson once, word for word, in its own short message.
${lesson('model')}

Step 1. Instructions for your own platform.
${lesson('instructions')}
${lesson('context')}
Call get_instruction_block twice for your platform, mode bootstrap and mode snapshot. The block is the bootstrap text, a blank line, then the snapshot text, wrapped in these exact markers. The bootstrap ends with a one task per chat rule. As you write it, show me its "Why:" line in plain words.
<!-- model-guidance:start -->
<!-- model-guidance:end -->
Where it goes:
${order.map(p=>`- ${NAMES[p]}: ${SURFACES[p]}`).join('\n')}
For a file: confirm the real path, back it up, replace only the one marked section or add it at the end, keep every other byte, show the diff, read it back. Stop on duplicated or malformed markers. If a sync tool or an organization owns the file, give me the text and change nothing. For an account setting: open the settings page in the in-app browser and ask me to sign in to my own account there. Never type, request or store passwords, codes or tokens. Confirm the signed-in account on the page, replace only the marked block, and read it back. If needed, fit a compact block with Revision, benchmark routing and safeguards. Preserve my other text. Verify the field fits before saving. With no in-app browser, give me the text and the menu path, and mark it done only after I confirm I saved it.

Step 2. Scheduled task for your own platform.
${lesson('scheduled')}
At first setup, ask once to save instructions and set up one refresh. After verified save, continue to the approved task.
List this platform's existing scheduled tasks first. Sort them into: consumer tasks that check or refresh model guidance in instructions, publisher tasks that research or publish a guide, and unrelated tasks. Never change publisher or unrelated tasks. Show me the consumer tasks. Keep only one active: reuse the best match, and pause the other consumer tasks after one yes from me. Pause, do not delete.
The one task: name "${TASK_NAME}", every two weeks, Tuesday at 1:00 PM in my local timezone. Use an anchored two-week recurrence. If only weekly is supported, use Tuesday at 1:00 PM and store the first scheduled Tuesday as the anchor in the prompt. Before fetching, exit on alternate weeks by taking whole calendar weeks since that anchor modulo two. Reuse an existing matching consumer task. A scheduler that lives only in this chat or expires within days does not count: say so and give me the task prompt.
Task prompt: "${TASK_NAME} for PLATFORM. Read the verified installed Revision. Call get_guidance for PLATFORM, sending only the platform and the known Revision and platform when available. If unchanged, exit before any write or notification. On a changed Revision get the bootstrap and snapshot from get_instruction_block. Verify the snapshot Revision matches get_guidance. Keep the last verified block if either call fails or Revisions differ. For each approved instructions target, back up files first or use the in-app browser for accounts and ask for sign-in if needed. Replace only the marked block and read it back. Report the old and new Revisions or no change. Never switch models, change other tasks, or research or publish a guide."
Replace PLATFORM before saving. Read the saved task back: name, schedule, timezone, status.
${many?`
Step 3. The other platforms, from here.
For each remaining platform, do steps 1 and 2 from this app only where you can make the change and read it back on this computer: files through a shell or a desktop-control tool, schedulers only through that platform's own documented files or commands. Use a signed-in browser for account settings only if I approve that session. Do not guess another vendor's scheduler format.

Step 4. Hand off what is left.
For unfinished platforms, hand off to the next app. Copy this prompt, update "Platforms to set up" to Platforms still to do and "Done so far", and keep the Baseline Revision. Tell me where to paste it. When all are verified, report completion.
`:''}
Report one line per platform: instructions UPDATED, PASTE NEEDED or SKIPPED, and task CREATED, REUSED, PROMPT ONLY or SKIPPED, with the schedule you saved and any tasks you paused.

Rules: only one active consumer task per platform. A scheduled run edits account settings only in an interactive session where I sign in. Do not install anything else. If a step fails, show the error and stop that platform.`;
 return {platforms:order,order,runner,task_name:TASK_NAME,schedule:'Every two weeks, Tuesday at 1:00 PM local time',prompt};
}
