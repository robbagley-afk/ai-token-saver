// Builds the one setup prompt a user pastes to install the instruction block and the refresh task on each platform.
import {lesson} from './lessons.mjs';
// Supported values only. Setup order comes from the caller.
export const SETUP_PLATFORMS=Object.freeze(['claude','codex','antigravity','chatgpt','grok']);
const NAMES={claude:'Claude',codex:'Codex',antigravity:'Gemini or Antigravity',chatgpt:'ChatGPT',grok:'Grok'};
const SURFACES={
 claude:'claude.ai > Settings > Account > Instructions for Claude. Claude Code file ~/.claude/CLAUDE.md.',
 codex:'File ~/.codex/AGENTS.md (Windows %USERPROFILE%\\.codex\\AGENTS.md).',
 antigravity:'Gemini CLI or Antigravity file ~/.gemini/GEMINI.md, or the global rules file that client documents. Gemini app: Settings, saved info.',
 chatgpt:'Settings > Personalization > Custom instructions.',
 grok:'Settings, custom instructions.'
};
export const SETUP_PROTOCOL='ats-setup-v2';
export const TASK_NAME='AI Token Saver guidance refresh';
export function buildSetupPrompt({platforms,revision,currentPlatform}){
 if(!Array.isArray(platforms)||!platforms.length||platforms.length>10||!platforms.every(p=>SETUP_PLATFORMS.includes(p)))throw Error('Unsupported platform list');
 if(typeof revision!=='string'||!revision.trim()||revision.length>128)throw Error('Invalid Revision');
 if(currentPlatform!==undefined&&!SETUP_PLATFORMS.includes(currentPlatform))throw Error('Unsupported current platform');
 const selected=[...new Set(platforms)];
 const runner=selected.includes(currentPlatform)?currentPlatform:selected[0];
 const order=[runner,...selected.filter(platform=>platform!==runner)];
 const many=order.length>1;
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

Start on ${NAMES[runner]}. Use only authorized controls. A host outside the selected scope makes no changes.

Show each step's lesson once.
${lesson('model')}

Step 1. Instructions for your own platform.
${order.includes('chatgpt')?'ChatGPT first setup: ask the user to choose GPT-6.1 Terra or the newest Terra shown, at Low (Light in Work), then Ask for Approval > Approve for me where offered. When you have finished this step, type "go". Then ask permission before installing the official ChatGPT browser extension. Prefer installed Edge. On Mac without Edge, ask permission to download Edge from Microsoft before installing the extension. Ask to use installed Chrome only when Edge is unavailable. Reuse connected Edge if it can open settings and verify the intended account and readback. Browser version alone never blocks setup. The user signs in. From the same browser profile use the extension to open chatgpt.com Settings > Personalization > Custom Instructions.':''}
${lesson('instructions')}
${lesson('context')}
Call get_instruction_block twice for your platform, mode bootstrap and mode snapshot. The block is the bootstrap text, a blank line, then the snapshot text, wrapped in these exact markers. The bootstrap ends with a one task per chat rule. As you write it, show me its "Why:" line in plain words.
<!-- model-guidance:start -->
<!-- model-guidance:end -->
Where it goes:
${order.map(p=>`- ${NAMES[p]}: ${SURFACES[p]}`).join('\n')}
For files: verify path, back up, update only the marked block, then verify the diff and readback. Stop if markers are malformed or another owner controls the file. For accounts: verify identity, preserve other text, save and reload. For manual steps give numbered, novice-friendly directions and say: When you have finished this step, type "go". Never type, request or store passwords, codes or tokens. Give a paste-ready block if access fails.

Step 2. Scheduled task for your own platform.
${lesson('scheduled')}
At first setup, ask once to save instructions and set up one refresh. After verified save, continue to the approved task.
List this platform's existing scheduled tasks first. Sort them into: consumer tasks that check or refresh model guidance in instructions, publisher tasks that research or publish a guide, and unrelated tasks. Never change publisher or unrelated tasks. Show me the consumer tasks. Keep only one active: reuse the best match, and pause the other consumer tasks after one yes from me. Pause, do not delete.
The one task: name "${TASK_NAME}", every two weeks, Tuesday at 1:00 PM in my local timezone. Use an anchored two-week recurrence. If only weekly is supported, use Tuesday at 1:00 PM and store the first scheduled Tuesday as the anchor in the prompt. Before fetching, exit on alternate weeks by taking whole calendar weeks since that anchor modulo two. Reuse an existing matching consumer task. A scheduler that lives only in this chat or expires within days does not count: say so and give me the task prompt.
Task prompt: "${TASK_NAME} for PLATFORM. Read the verified installed Revision. Call get_guidance for PLATFORM, sending only the platform and the known Revision and platform when available. If unchanged, exit before any write or notification. On a changed Revision get the bootstrap and snapshot from get_instruction_block. Verify the snapshot Revision matches get_guidance. Keep the last verified block if either call fails or Revisions differ. Use the same approved extension profile for ChatGPT. If unavailable, leave a pending update for the next signed-in extension session. Back up files, write only the marked block, verify readback, and report revisions. Do not change models or other tasks."
Replace PLATFORM before saving. Read the saved task back: name, schedule, timezone, status.
${many?`
Step 3. The other platforms, from here.
Work through selected platforms in order. Use supported, approved controls with readback.

Step 4. Hand off what is left.
Hand off only to the next unfinished selected app in the saved order. Carry the remaining list, completed work, pending steps, and Revision. Never hand off to an unselected app.
`:''}
Report one line per platform: instructions UPDATED, PASTE NEEDED or SKIPPED, and task CREATED, REUSED, PROMPT ONLY or SKIPPED, with the schedule you saved and any tasks you paused.

Rules: only one active consumer task per platform. For other account settings, use an interactive signed-in session. Do not install anything else. If a step fails, show the error and stop that platform.`;
 return {setup_protocol:SETUP_PROTOCOL,platforms:order,order,runner,task_name:TASK_NAME,schedule:'Every two weeks, Tuesday at 1:00 PM local time',prompt};
}
