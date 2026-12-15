---
name: xlf-tooling-fundamentals
description: "Shared fundamentals for working with Business Central AL XLF localization files via NAB AL Tools: app discovery, language code derivation, translation tone, XLF handling rules, tool output interpretation, and technical preservation rules (placeholders, backslashes, maxLength). Use before translating, reviewing, or managing glossaries for XLF files."
user-invocable: false
---

# XLF Tooling Fundamentals

Shared background knowledge for any work on Business Central AL XLF localization files using NAB AL Tools. The [translate-xlf-files](../translate-xlf-files/SKILL.md), [review-xlf-files](../review-xlf-files/SKILL.md), and [manage-glossary](../manage-glossary/SKILL.md) skills all depend on this skill — read it before starting any of those workflows.

## App Discovery

Identify which BC app to work with before starting:

- **Current file in AL app** (app.json in root): Use that app's Translations folder
- **No app context**: Find all `app.json` files in workspace root folders, filter to those with `"TranslationFile"` in `features` array, present qualifying apps for selection

**Note**: `al_build` only builds the currently active app, so correct app context is essential.

## Language Code Derivation

**Extract target language** from XLF filename: `<basename>.<lang>.xlf`

- Example: `Test CI.da-DK.xlf` → target language `da-DK`
- Use this code for glossary fetching and translation output

## Translation Style & Tone

Follow Business Central UI conventions:

- **Formal/neutral tone** — professional language, no colloquialisms
- **Consistent terminology** — align with BC translations and glossary
- **Audience** — business users, accountants, administrators
- **Localize, don't just translate** — adapt to target market's business practices and UI patterns
- **Clarity** — immediately understandable to business users
- **Brevity** — concise, especially for UI elements
- **Consistency** — same term translated the same way throughout
- **Naturalness** — reads as if originally written in target language

## XLF File Handling Rules

**NEVER manually edit or copy XLF files.** Only use NAB AL Tools commands:

- `saveTranslatedTexts` — save translations
- `refreshXlf` — refresh/sync XLF files
- `createLanguageXlf` — create new language files (never copy existing ones)
- `buildAlPackage` — generate .g.xlf files

**Rationale**: XLF files have complex XML with precise metadata, trans-unit IDs, and state attributes. Manual editing or copying corrupts this structure.

## Tool Output Interpretation - JSON Parsing

All tools return JSON-formatted data where backslashes are escaped:

- JSON `\\` = XLF content has `\` (1 backslash)
- JSON `\\\\` = XLF content has `\\` (2 backslashes)

**Example:**

```json
{ "sourceText": "Line 1\\Line 2" }
```

This means the actual XLF has `Line 1\Line 2` (1 backslash), NOT 2 backslashes.

**When validating:** Always parse the JSON layer first to count actual backslashes in XLF content, never count backslashes directly in JSON output.

## Reading Tool Results

Tool results may be written to disk when they exceed ~8KB. When this happens:

1. Use `read_file` with `startLine=1, endLine=2000` to read the full content
2. If the file is larger than 2000 lines, continue with additional `read_file` calls using the next range
3. Always read the complete tool result before processing — do not rely on truncated previews

# Technical Preservation Rules

Technical preservation requirements for translating or reviewing Business Central AL XLF/XLIFF files. These rules are **mandatory** across all workflows (Translation, Review, Glossary) — no exceptions.

- Never translate the application Name from app.json
- Use glossary terms verbatim (from `getGlossaryTerms`)
- **Longest-match strategy** — apply longer glossary phrases first when terms overlap

## Core Rules

### 1. Escape Sequences

**MUST preserve backslash sequences exactly - same count, same position. Never convert to actual newlines.**

```xml
<!-- CORRECT: Backslash count matches source -->
<source>First line\\Second line\\\Third line</source>
<target>Première ligne\\Deuxième ligne\\\Troisième ligne</target>

<source>Warning:\Data will be lost\\Proceed with caution</source>
<target>Advarsel:\Data vil gå tabt\\Fortsæt med forsigtighed</target>

<!-- WRONG: Actual line break instead of \\ -->
<source>First line\\Second line</source>
<target>Première ligne
Deuxième ligne</target>

<!-- WRONG: Changed backslash count (2 → 4) -->
<source>Line 1\\Line 2</source>
<target>Linje 1\\\\Linje 2</target>

<!-- WRONG: Changed backslash count (1 → 2) -->
<source>Path\a\Folder</source>
<target>Sti\en\\Mappe</target>
```

### 2. Placeholders

**MUST preserve %1, %2, %3 unchanged. Maintain order unless target grammar requires it.**

```xml
<source>Delete %1 records from table "%2"?</source>
<target>Slet %1 poster fra tabellen "%2"?</target>
```

### 3. XML Tags and Markup

**MUST maintain all XML structure exactly. Translate content only, never markup.**

```xml
<source>Click <g id="1">here</g> to continue</source>
<target>Klik <g id="1">her</g> for at fortsætte</target>
```

### 4. Length Constraints

**MUST respect maxLength when specified. Count characters per translation as you produce it — never estimate. If `len(targetText) > maxLength`, shorten and recount before saving. If it genuinely cannot fit, ask the user.**

```
Source: "Customer Ledger Entry" (maxLength: 20)
✓ "Kundreskontra" (13 chars)  ← count verified
✗ "Kundekontoindgangspost" (25 chars)  ← 25 > 20, must shorten

Code abbreviation trap — count, don't estimate:
  PREFIX (13) + SUFFIX_A (7) = 20 ✓
  PREFIX (13) + SUFFIX_B (8) = 21 ✗
```

### 5. Punctuation and Whitespace

**MUST preserve leading/trailing spaces, punctuation marks (!, ?, :, ;, ., etc.), special punctuation (—, –, …), quotes ('single' vs "double"), symbols (©, ®, ™, €, $, etc.).**

```xml
<source>Are you sure?!</source>
<target>Er du sikker?!</target>
```

### 6. Capitalization

**Follow target language conventions while respecting source intent (Title Case, ALL CAPS, etc.).**

```xml
<source>FINAL CONFIRMATION</source>
<target>ENDGYLDIG BEKRÆFTELSE</target>
```

### 7. Special Characters

**MUST preserve progress placeholders (#1####), non-breaking spaces, Unicode characters, all symbols exactly as they appear.**

```xml
<source>Processing\\Record: #1#####################</source>
<target>Behandler\\Post: #1#####################</target>
```

## Quick Validation

Before saving translations:

- [ ] Backslash sequences (`\` or `\\`) preserved exactly
- [ ] All %1, %2, etc. unchanged
- [ ] XML tags match source
- [ ] Within maxLength if specified — **character count explicitly verified** (not estimated)
- [ ] Punctuation/whitespace intact
- [ ] No targetText is identical to sourceText without an explicit reason (e.g., proper noun, universal abbreviation, term is the same in the target language) — identity must be a conscious decision, not a default

## References

- Business Central: Backslash sequences (`\` or `\\`) for line breaks and escaping in messages/labels
- AL: %1, %2, %3 for runtime value substitution
- XLIFF 1.2: XML structure and markup rules
