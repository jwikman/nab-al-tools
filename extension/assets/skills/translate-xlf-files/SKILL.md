---
name: translate-xlf-files
description: "Translate Business Central AL XLF localization files using NAB AL Tools, applying glossary terms and technical preservation rules via a fresh-context-per-chunk, parallel per-language subagent architecture. Use when asked to translate XLF files, add translations for a new language, or complete pending translations."
argument-hint: "[language like Swedish or da-DK] [batch size] [file path]"
---

# Translate XLF Files

Translate Business Central AL XLF localization files using NAB AL Tools with a fresh-context-per-chunk architecture: a prep subagent handles discovery, then one subagent per language translates in parallel.

## Prerequisite

Read [xlf-tooling-fundamentals](../xlf-tooling-fundamentals/SKILL.md) completely before proceeding. It covers app discovery, language code derivation, translation tone, XLF handling rules, JSON parsing, and the mandatory technical preservation rules — all of which apply throughout this workflow.

## Tool Availability

This skill's default workflow never calls NAB AL Tools language model tools directly from the orchestrator — it delegates every call (`buildAlPackage`, `refreshXlf`, `getGlossaryTerms`, `getTranslatedTextsMap`, `getTextsToTranslate`, `saveTranslatedTexts`; `createLanguageXlf` for new languages) to `NAB-XLF-Translator` subagents.

- **You were dispatched as a worker (prep or per-language subagent) and are missing a required tool** → report the gap to your caller. Do not delegate further.
- **You can delegate work to another agent (and are not already a dispatched worker)** → you are the orchestrator. Follow the Orchestration Steps below as written; they already spawn the prep subagent and per-language subagents for you. You don't need these tools yourself.
- **You cannot delegate, but you have the required tools yourself** → see [Sequential Fallback](#sequential-fallback).
- **You cannot delegate and do not have the required tools** → inform the user: "NAB AL Tools language model tools are not available in this environment, and this session cannot delegate to another agent. Install/enable the NAB AL Tools VS Code extension, or switch directly to the NAB-XLF-Translator agent (which has these tools built in), to use this skill."

## Sequential Fallback

When you cannot delegate to another agent, tell the user you're running without subagent dispatch, so multiple languages will be translated one at a time instead of in parallel. Then skip the prep-subagent/parallel-per-language architecture entirely and run the workflow yourself, directly and sequentially (see the Todo Management section's "direct invocation" example): build the app, then refresh and translate each language's XLF file in turn, then do the final verification.

---

## Architecture Overview

### Orchestrator

Keep the orchestrator's own context minimal by delegating preparation to a subagent:

1. Spawn a **prep subagent** (`NAB-XLF-Translator`) that builds and refreshes XLF files
2. Receive a compact JSON summary with untranslated counts and XLF paths
3. Ask the user to confirm scope
4. Spawn **one `NAB-XLF-Translator` subagent per language in parallel** for translation
5. Manage multi-subagent continuation when text count exceeds ~500 per language

**Why a prep subagent?** Direct tool calls (build, refreshXlf, etc.) accumulate thinking blocks and tool results in the orchestrator's context. With extended thinking models, these immutable thinking blocks can cause API errors when the context grows large before subagent spawning. The prep subagent isolates all preparation context.

### Subagent (NAB-XLF-Translator)

Each translation invocation handles **one language** and gets a fresh context window:

1. Fetches glossary and translated texts map via direct tool calls (once at session start)
2. Self-loops: `getTextsToTranslate → translate → saveTranslatedTexts → repeat`
3. Stops at max 4 iterations or when no untranslated texts remain
4. Returns a summary to the orchestrator

### Parallel Execution Model

- All languages are translated **simultaneously** — one subagent per language
- Each subagent operates on a **different XLF file** — no file conflicts
- Tools are safe for concurrent use: read/write operations target separate files, Node.js serializes I/O through the event loop
- After all parallel subagents return, any language with `moreTextsRemain` gets another parallel batch

### Why Per-Subagent Loading

- **Fresh context** — each subagent gets a clean context window with up-to-date data
- **No orchestrator bloat** — glossary and text map data stay out of the orchestrator's context
- **Simple architecture** — no URI indirection; subagents call tools directly
- **Scalable** — works for 50 or 5000 terms

### Batch Sizing

- **100 texts per iteration**
- **One save per fetch** — translate all fetched texts, then save in a single `saveTranslatedTexts` call
- **4 iterations per subagent** (~400 texts max)
- **Multiple subagents** for remaining texts

```
PREPARATION SUBAGENT (spawned by orchestrator):
├─ Build app: buildAlPackage → regenerate .g.xlf
│  └─ If build fails: return error details → orchestrator asks user
├─ Find all target XLF files in Translations folder
├─ Check for local glossary.tsv
├─ For each language XLF file: refreshXlf → read untranslated count
└─ Return JSON summary: app name, per-language counts, XLF paths

ORCHESTRATOR receives compact summary:
├─ Present scope: "sv-SE: 42 untranslated, da-DK: 150 untranslated"
├─ If all languages show 0 untranslated: Report "All up to date" → STOP
└─ Ask user to confirm before proceeding

SPAWN SUBAGENTS IN PARALLEL (all languages simultaneously):
│
├─ For each language, spawn NAB-XLF-Translator subagent with:
│  ├─ XLF file path, target language
│  ├─ Local glossary path (if exists)
│  └─ Batch size (100), max iterations (4)
│
├─ All subagents run in parallel (one per language):
│  ├─ Fetch glossary + translated texts map via tool calls (once at start)
├─ LOOP: getTextsToTranslate(offset=0, limit=100) → translate ALL → save ALL in one call
├─ Stop when returnedCount == 0 OR iteration >= 4
│  └─ Return summary (texts translated, more remain?)
│
└─ Wait for ALL subagents to return

CONTINUATION (if any language has moreTextsRemain):
│
WHILE any language reports moreTextsRemain:
│  ├─ Spawn another parallel batch — only for languages with remaining texts
│  ├─ Each new subagent fetches fresh glossary and translated texts map at session start
│  └─ Collect summaries
END WHILE

FINAL VERIFICATION:
├─ For each language: refreshXlf → confirm all texts translated
└─ Summary table (10 most challenging translations per language)
```

## Orchestration Steps

### Step 1: Preparation Subagent

**Immediately** spawn a single `NAB-XLF-Translator` subagent to handle all preparation work — do not analyze the workspace, discover apps, or resolve paths first. The prep subagent handles all discovery. The dispatch prompt must clearly state this is a **preparation-only task** (not translation).

**Subagent prompt template:**

```
---
invocation: subagent
parent: translate-xlf-files
---

## Task: Translation Preparation (NOT translation)

You are preparing translation data for the orchestrator. Do NOT translate any texts.

### Instructions
1. Build the app: call `buildAlPackage` to compile and regenerate .g.xlf files
   - If build fails: return the error details immediately
2. Find all target XLF files in the Translations folder
3. Check for a local `glossary.tsv` in the Translations folder
4. For each XLF file: call `refreshXlf` to sync with the updated .g.xlf
   - The refreshXlf result includes untranslated count — use this value directly
   - Do NOT call `getTextsToTranslate` to count untranslated texts
5. Return a JSON summary (and nothing else) in this exact format:

{
  "buildSuccess": true,
  "app": "<app name from app.json>",
  "localGlossaryExists": true/false,
  "localGlossaryPath": "<path to glossary.tsv, if exists>",
  "languages": [
    {
      "code": "sv-SE",
      "xlfPath": "<full path to XLF file>",
      "untranslatedCount": 42
    }
  ]
}

Do NOT use the todo tool. Do NOT ask the user interactive questions. Do NOT translate any texts. Return ONLY the JSON summary.
```

**On failure** (build error): Present the error details from the prep subagent to the user and ask for guidance.

### Step 2: Scope Summary & User Confirmation

Parse the prep subagent's JSON summary and present a scope table:

```
Translation scope:
- Eagle.sv-SE.xlf: 42 untranslated texts
- Eagle.da-DK.xlf: 150 untranslated texts
```

- **If all languages show 0 untranslated**: Report "All translations are up to date." and stop
- **Otherwise**: Ask the user to confirm before proceeding with translations

### Step 3: Spawn Translator Subagents in Parallel

Invoke **one `NAB-XLF-Translator` subagent per language simultaneously**. Place all subagent-dispatch calls in the same tool-call turn so they execute in parallel.

Each subagent receives:

- **XLF file path** — the target translation file
- **Target language** — derived from XLF filename
- **Local glossary path** — path to glossary.tsv if it exists (from prep summary)
- **Batch size** — 100 texts per iteration
- **Max iterations** — 4 (safety guard, ~400 texts)

**Subagent prompt template:**

```
---
invocation: subagent
parent: translate-xlf-files
---

## Task: Translate <basename>.<lang>.xlf to <Language Name>

### Load Context First

At the start of your session, fetch glossary and translated texts directly:

1. `getGlossaryTerms(targetLanguage="<lang>"[, localGlossaryPath="<localGlossaryPath if exists>"])`
2. `getTranslatedTextsMap(filePath="<xlfPath>", limit=250, sampling="even", outputFormat="tsv")`

Both results may be written to disk when they exceed ~8KB. When that happens, use `read_file(startLine=1, endLine=2000)` — if the file is larger than 2000 lines, continue with additional `read_file` calls until you have read the complete content. Do not rely on truncated previews.

Keep both results in context for the entire self-loop — do not re-fetch.

### Target
- **XLF file path**: `<xlfPath>`
- **Target language**: `<lang>` (<Language Name>)
- **Untranslated count**: <count>

### Self-Loop Instructions
1. Fetch glossary and translated texts map using the tool calls above
2. Follow the technical rules from the `xlf-tooling-fundamentals` skill (auto-loaded or read directly if not already in context) — do NOT skip them
3. Self-loop: `getTextsToTranslate(filePath="<xlfPath>", offset=0, limit=100)` → translate ALL fetched texts → save ALL in one `saveTranslatedTexts` call → repeat
4. Stop when no untranslated texts remain or 4 iterations reached
5. Return a structured summary:
   - Texts translated: count
   - More texts remain: Yes/No
   - Errors: count and details
   - Warnings: list

Do NOT ask the user interactive questions — return all issues in your summary instead.
Translate continuously — no pauses, no permission requests. Use glossary terms verbatim. Follow BC UI conventions for <Language Name>.
```

### Step 4: Collect Summaries & Handle Continuations

After all parallel subagents return, collect each summary:

- **Texts translated**: Total count from this subagent session
- **More texts remain**: Whether the subagent hit its iteration limit
- **Errors/warnings**: Any issues encountered

**If any language reports `moreTextsRemain: true`** (hit 4-iteration limit):

1. Spawn another parallel batch of subagents — only for languages that still have remaining texts
2. Each new subagent fetches fresh glossary and translated texts map at session start
3. Repeat until all languages report no texts remaining

Each new subagent gets a fresh context window, avoiding context exhaustion from long translation sessions.

### Step 5: Final Summary

After all subagent sessions complete for all languages:

1. Run `refreshXlf` one final time per language. If you have `refreshXlf` yourself, call it directly for a single language, or spawn subagents for multiple languages to verify them in parallel. If you don't have the tool (delegation-only orchestrator), delegate every call to a subagent regardless of language count.
2. Confirm all texts are translated
3. Present a combined summary table (10 most challenging translations per language)

## Self-Loop Translation Pattern (Subagent Behavior)

When translating, the subagent operates in a continuous self-loop rather than processing a single batch and stopping. This eliminates round-trip overhead between orchestrator and subagent for each batch.

### Loop Structure

```
READ glossary and translated texts map (see Step 3 subagent prompt template above)

iteration = 0
LOOP:
  1. Fetch: getTextsToTranslate(offset=0, limit=100)
  2. IF returnedCount == 0 → EXIT LOOP (all texts translated)
  3. Translate ALL fetched texts: apply glossary, preserve technical elements, validate
  4. Save ALL translations in ONE call: saveTranslatedTexts(translations, targetState="translated")
  5. iteration += 1
  6. IF iteration >= 4 → EXIT LOOP with warning (max iterations reached)
  7. GOTO 1
END LOOP

RETURN summary to orchestrator
```

### Key Rules

- **Always offset=0** — after saving, untranslated set changes; restart from 0
- **Batch size: 100** per `getTextsToTranslate` call
- **One save per fetch** — translate all fetched texts, then save them in a single `saveTranslatedTexts` call (do NOT split into sub-batches)
- **Max iterations: 4** — safety guard (~400 texts); return summary if reached
- **No pauses** — translate continuously, no permission requests
- **Use the tool's own counts** — `saveTranslatedTexts` returns `{ savedCount, propagatedCount }`; use these directly for progress/summary reporting instead of counting the translations array yourself
- **Brief progress** — "Batch N: Saved X translations. Continuing..." (append ", Y auto-propagated to matching source texts" when `propagatedCount > 0`)

### Termination

1. `getTextsToTranslate` returns 0 → all done
2. 4 iterations reached → return `"moreTextsRemain": true`
3. Tool fails twice consecutively → return error details

### Summary Format

Return structured summary when the loop ends:

```
Translation Summary:
- Texts translated: <count>  (sum of savedCount across all saveTranslatedTexts calls this session)
- Auto-propagated: <count>  (sum of propagatedCount across all saveTranslatedTexts calls; omit line if 0)
- Iterations completed: <count>
- More texts remain: Yes/No
- Errors: <count and details, if any>
- Warnings: <list, if any>
```

### Reasoning Efficiency

Keep internal reasoning concise to maximize translation throughput:

- **Glossary lookup**: Note only matching terms, not non-matches
- **Technical validation**: List only elements that need attention, not every element checked
- **Translation reasoning**: Brief justification only for non-obvious choices; skip reasoning for straightforward translations
- **Progress tracking**: Minimal — iteration count and texts remaining, not per-text status

### Todo Management

Create a todo list at the start of each session. Example (single language, when invoked as subagent):

```
1. Fetch glossary and translated texts map (getGlossaryTerms + getTranslatedTextsMap)
2. Translate MyApp.da-DK.xlf to Danish (self-loop)
3. Return summary to orchestrator
```

Example (direct invocation with multiple languages, no subagent dispatch available):

```
1. Build AL app and generate .g.xlf files
2. Pre-load reference data for all languages
3. Translate MyApp.da-DK.xlf to Danish
4. Translate MyApp.sv-SE.xlf to Swedish
5. Final verification: run refreshXlf on all language files
6. Generate final summary tables
```

Mark in-progress before starting, completed after finishing. Update with batch progress (e.g., "Translate MyApp.da-DK.xlf to Danish (850/1250 texts)"). Final verification failures must be investigated and resolved.

## Translation Quality

**Technical preservation:** Follow the mandatory rules in [xlf-tooling-fundamentals](../xlf-tooling-fundamentals/SKILL.md).

**Glossary:** Use exact terms, **longest-match strategy** (sort by length descending, apply longest first).

**Context:** Reference the context field (e.g., "Table Customer - Field Name - Property Caption") for UI element type and terminology.

**Never copy source as translation:** All XLF texts are intentionally translatable (use `Locked = true` in AL to exclude). Translate every text, including technical codes. Use the `comment` field for context. If targetText equals sourceText, confirm it's genuinely the same in the target language (proper noun, universal abbreviation). If uncertain, ask the user.

## Batch Processing Rules

### Continuous Operation

- **User confirmation required** before starting translations (after scope discovery — see Step 2)
- Once confirmed, automatically progress through batches — no interruptions between batches
- **Stop only when**: refreshXlf confirms all translated, user says stop, or tool errors block progress
- **Progress format**: Before: "Batch N: Fetching 100 texts" / After: "Batch N: Saved X. Y remain. Continuing..."

## Multi-Language Projects

**Process in parallel**: All languages are translated simultaneously, one subagent per language.

- ✅ Spawn Swedish + Danish subagents in parallel → both translate concurrently
- ✅ After all return, spawn continuation subagents (parallel) for any language with remaining texts
- Each subagent operates on a separate XLF file — no conflicts

## Error Handling

### Automatic Recovery

When a tool call fails:

1. Read the complete error message
2. Auto-retry once with adjusted parameters if error suggests a fix
3. Common fixes: `getTextsToTranslate` returns 0 unexpectedly → `refreshXlf` then retry; `saveTranslatedTexts` fails → verify format, retry
4. If retry fails: provide diagnostic details and ask for guidance

### When to Ask

- Translation exceeds maxLength and can't be shortened without losing meaning
- Ambiguous or unclear placeholders
- Source text ambiguous and `comment` doesn't clarify
- Tool fails twice with same parameters

### Don't Ask About

- Progress summaries between batches, or permission to retry (auto-retry first)

## Anti-Patterns (Forbidden)

- ❌ Creating Python/Node.js scripts for "automation"
- ❌ Suggesting external tools (Crowdin, Lokalise, etc.)
- ❌ Creating "completion guides" or "recommended approaches"
- ❌ Bulk-translating outside NAB AL Tools
- ❌ Manually editing XLF files with generic file read/write or string-replacement operations

## Final Summary

After **all** languages complete, provide one markdown table per language **only for translations completed in this session** (10 most challenging: complex placeholders, long length, heavy formatting, glossary usage). Skip languages with no new translations.

### Review Status

Aggregate review status from each language's final `refreshXlf`:

- The `refreshXlf` result includes `needsReviewCount` — use this value directly, do NOT re-derive it from other calls
- Report per language: "X translations need review" or "All completed"
- If any need review: "Some translations require review. Would you like to start the Review Workflow?" (use the [review-xlf-files](../review-xlf-files/SKILL.md) skill)
- If all complete: "All translations completed with no items needing review"
