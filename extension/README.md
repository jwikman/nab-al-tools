# NAB AL Tools

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Version](https://img.shields.io/github/v/release/jwikman/nab-al-tools?include_prereleases)](https://marketplace.visualstudio.com/items?itemName=nabsolutions.nab-al-tools)
[![Installs](https://vsmarketplacebadges.dev/installs-short/nabsolutions.nab-al-tools.svg)](https://marketplace.visualstudio.com/items?itemName=nabsolutions.nab-al-tools)
[![Actions Status](https://github.com/jwikman/nab-al-tools/workflows/Tests/badge.svg)](https://github.com/jwikman/nab-al-tools/actions)

**NAB AL Tools** is a comprehensive development and translation management extension for AL language and Microsoft Dynamics 365 Business Central. This powerful toolkit streamlines your AL development workflow with advanced XLIFF translation management, automated documentation generation, AI-powered language model integration, and much more.

## NAB Solutions and SmartApps

NAB AL Tools is developed and maintained by the people at [NAB Solutions](https://nabsolutions.com/),
a Microsoft Dynamics 365 consulting and development firm, and [SmartApps](https://smartappsford365.com/),
an AppSource application provider. We've open-sourced this extension to contribute to the Business Central
development community and welcome external contributions that help improve and expand its capabilities.

## Key Highlights

🌐 **Professional Translation Management** - Complete XLIFF workflow with base app matching and state management<br>
📚 **Automated Documentation** - Generate external and tooltip documentation from your AL code<br>
🤖 **AI Language Model Integration** - Built-in tools for AI-assisted translation workflows<br>
⚡ **Productivity Features** - Code snippets, hover providers, keyboard shortcuts, and project templates<br>
🔧 **Development Tools** - Permission set generation, object renumbering, and debugging utilities

## Table of Contents

[Features](#features)

- [XLIFF Tools](#xliff-tools)
  - [NAB: Refresh XLF files from g.xlf](#nab-refresh-xlf-files-from-gxlf)
  - [NAB: Match translations from external XLF file](#nab-match-translations-from-external-xlf-file)
  - [NAB: Find next untranslated text (Ctrl+Alt+U)](#nab-find-next-untranslated-text-ctrlaltu)
  - [NAB: Find untranslated texts](#nab-find-untranslated-texts)
  - [NAB: Find multiple targets in XLF files](#nab-find-multiple-targets-in-xlf-files)
  - [NAB: Find translated texts of current line](#nab-find-translated-texts-of-current-line)
  - [NAB: Find source of current Translation Unit ("F12" in xlf files)](#nab-find-source-of-current-translation-unit-f12-in-xlf-files)
  - [NAB: Sort XLF files as g.xlf](#nab-sort-xlf-files-as-gxlf)
  - [NAB: Update g.xlf](#nab-update-gxlf-️-experimental)
  - [NAB: Update all XLF files](#nab-update-all-xlf-files-️-experimental)
  - [NAB: Copy \<source\> to \<target\>](#nab-copy-source-to-target)
  - [NAB: Copy all \<source\> to untranslated \<target\>](#nab-copy-all-source-to-untranslated-target)
  - [NAB: Download Base App Translation files](#nab-download-base-app-translation-files)
  - [NAB: Match Translations From Base Application](#nab-match-translations-from-base-application)
  - [NAB: Create translation XLF for new language](#nab-create-translation-xlf-for-new-language)
  - [NAB: Create XLF with selected Source Language](#nab-create-xlf-with-selected-source-language)
  - [NAB: Import Translations by Id](#nab-import-translations-by-id)
  - [Show translations on hover](#show-translations-on-hover)
- [NAB-XLF-Translator Agent](#nab-xlf-translator-agent)
- [Language Model Tools](#language-model-tools)
  - [buildAlPackage](#buildalpackage)
  - [refreshXlf](#refreshxlf)
  - [getTextsToTranslate](#gettextstotranslate)
  - [getTranslatedTextsMap](#gettranslatedtextsmap)
  - [getTranslatedTextsByState](#gettranslatedtextsbystate)
  - [saveTranslatedTexts](#savetranslatedtexts)
  - [createLanguageXlf](#createlanguagexlf)
  - [getTextsByKeyword](#gettextsbykeyword)
  - [getGlossaryTerms](#getglossaryterms)
  - [openFile](#openfile)
- [MCP Server](#mcp-server)
- [Documentation](#documentation)
  - [NAB: Generate External Documentation](#nab-generate-external-documentation)
  - [NAB: Generate ToolTip Documentation](#nab-generate-tooltip-documentation)
- [Command Line Interface](#command-line-interface)
- [Other Features](#other-features)
  - [NAB: Edit Xliff Document](#nab-edit-xliff-document)
  - [Suppress diagnostics with pragma (Code Actions)](#suppress-diagnostics-with-pragma-code-actions)
  - [NAB: Export Translations to .csv](#nab-export-translations-to-csv)
  - [NAB: Export Translations to .csv (Select columns and filter)](#nab-export-translations-to-csv-select-columns-and-filter)
  - [NAB: Create PermissionSet for all objects](#nab-create-permissionset-for-all-objects)
  - [NAB: Import Translations from .csv](#nab-import-translations-from-csv)
  - [NAB: Convert to PermissionSet object](#nab-convert-to-permissionset-object)
  - [NAB: Renumber AL objects](#nab-renumber-al-objects)
  - [NAB: Create AL Project from Template](#nab-create-al-project-from-template)
  - [NAB: Report Issue](#nab-report-issue)
- [Snippets](#snippets)

[Requirements](#requirements)

[Extension Settings](#extension-settings)

[Contributing](#contributing)

[Limitations](#limitations)

## Features

### XLIFF Tools

The workflow for working with these XLIFF tools are

1. Write your code
1. Build your app, so that the g.xlf file gets updated
1. Execute "NAB: Refresh XLF files from g.xlf" from the Command Palette
1. Execute "NAB: Find next untranslated text" from the Command Palette and handle the untranslated/modified translation until you've handled them all

![XLIFF tools](images/gifs/RefreshFromGXlf.gif)

#### NAB: Refresh XLF files from g.xlf

Iterates the g.xlf file and updates all language xlf files. The default behavior is to insert the tags mentioned below. If the setting `NAB.UseTargetStates == true` the `state` attribute of `<target>` is modified instead.

- The xlf files gets the same ordering as g.xlf
- Translations marked as translate=no gets removed
- Modified translations gets prefixed with `[NAB: REVIEW]` or `<target state="needs-adaptation">`.
- New translations with the same source language as g.xlf gets copied to target, but prefixed with `[NAB: REVIEW]` or `<target state="needs-review-translation">`.
- New translations with other source language than g.xlf is replaced with `[NAB: NOT TRANSLATED]` or `<target state="new">`
- If the setting `NAB.MatchTranslation` is enabled and a not translated text is found, it tries to match the source texts to find if this text has been translated before. Read more in the `NAB.MatchTranslation` setting.
- If a translation tag (`[NAB: NOT TRANSLATED]`, `[NAB: REVIEW]` and `[NAB: SUGGESTION]`) is added, there is also an added note that explains why this is done. The note can be identified by the "from" attribute that is set to "NAB AL Tools". If this note exists when the `NAB: Refresh XLF files from g.xlf` is executed again and the translation tag is removed, this note will be removed.
  - If the setting `NAB.UseTargetStates` is enabled this note is added as well. The note is then removed when the target state attribute is set to "translated".

_Please create an issue if you have an opinion of how the target states should be used or if you wish to see more functionality that improves the workflow when working with translation tools._

![Refresh XLF files from g.xlf](images/gifs/RefreshFromGXlfCorrection.gif)

#### NAB: Match translations from external XLF file

Works similar as `NAB: Refresh XLF files from g.xlf`, but you will first need to select another xlf file to use for matching (read more about matching in the `NAB.MatchTranslation` setting documentation).

- Only xlf files with the same target language as the selected xlf file will be modified.

#### NAB: Find next untranslated text (Ctrl+Alt+U)

Quickly navigates to the next translation that needs attention. This feature helps you efficiently work through all translations that require review or completion.

When `NAB.UseTargetStates` is set to `false` (default):

- The command searches for and selects the next occurrence of `[NAB: NOT TRANSLATED]`, `[NAB: REVIEW]`, or `[NAB: SUGGESTION]` tags
- For `[NAB: NOT TRANSLATED]` tags: Replace the tag with your translation
- For `[NAB: REVIEW]` tags: Review and update the translation as needed, then remove the tag
- For `[NAB: SUGGESTION]` tags: Review the suggested translation (added by source matching), update if needed, then remove the tag

When `NAB.UseTargetStates` is set to `true`:

- The command searches for any target with a state that requires attention
- This includes any state except `final`, `signed-off`, or `translated`
- The `[NAB:*]` tags aren't used in this mode as state attributes control the workflow instead

Use this command repeatedly to efficiently process all translations that need attention.

#### NAB: Find untranslated texts

Uses the Find in Files feature to search for translation units in need of review or translation.

#### NAB: Find multiple targets in XLF files

Use this command to find all places where you've got multiple targets, caused by the matching finding multiple sources with different translations

#### NAB: Find translated texts of current line

Place the cursor on a AL code line that should be translated and execute this command to find any translations of the selected line. If there are only one translation file, the translation file will be opened with the translation selected. If there are more than one translation file (or if the translation could not be found in the only translation file), the Find in Files feature will be used to find all occurrences of the translations.

![Find translated texts of current line](images/gifs/FindTranslatedTextsOfCurrentLine.gif)

#### NAB: Find source of current Translation Unit ("F12" in xlf files)

Place the cursor somewhere in a trans-unit node in the xlf file and execute this command to navigate to the source code for that translation.

![Find source of current Translation Unit](images/gifs/FindSourceCodeOfCurrentLine.gif)

#### NAB: Sort XLF files as g.xlf

Updates all language xlf files with the same sorting as the g.xlf file

#### NAB: Copy \<source\> to \<target\>

Copies the content of the \<source\> element to the \<target\> element. Use this when positioned on a target line in an xlf file.

#### NAB: Copy all \<source\> to untranslated \<target\>

Copies the content of the \<source\> element to the \<target\> element for all translation units that is untranslated. All copied targets are optionally marked for review. This might be useful if your code that was converted from C/AL contained only translated texts, with no ENU (en-US) translation. After this has been done, all texts in source code can be changed to english over time.

#### NAB: Update g.xlf ⚠️ Experimental

Updates the g.xlf file from AL files. Practical if you need to update translations when you don't have all symbols to compile the solution.

**⚠️ Note:** This is an experimental feature. While it works well, it's not 100% identical to the AL compiler output. **The recommended approach is to build your application with F5 or Ctrl+Shift+B to ensure the g.xlf file is updated correctly.**

**When to use:**

- When you can't compile due to missing dependencies
- Quick translation updates during development
- When full build isn't feasible

All new trans-units will be placed in the bottom of the g.xlf file. When a build is done later, the g.xlf will be sorted in the correct way. Use the functions `NAB: Sort XLF files as g.xlf` or `NAB: Refresh XLF files from g.xlf` to sort the translated files in the same way as g.xlf.
The only case where this function will remove an existing trans-unit from the g.xlf file is if a text has been changed to Locked = true.

Note: This function relies completely on text matching (hence no need for symbols). This has a couple of consequences:

- Make sure that the code is correctly formatted. Use the auto format functionality from the AL Language extension for this.
- There are probably cases that we just don't support yet. If you find one, please report an issue at [GitHub](https://github.com/jwikman/nab-al-tools/issues) with as much info as possible for us to reproduce the issue (the AL file, the g.xlf file etc.)

#### NAB: Update all XLF files ⚠️ Experimental

Runs the feature [NAB: Update g.xlf](#nab-update-gxlf-️-experimental) followed by [NAB: Refresh XLF files from g.xlf](#nab-refresh-xlf-files-from-gxlf).

**⚠️ Note:** Uses the experimental g.xlf update feature. **The recommended approach is to build your application via the AL extension and then use `NAB: Refresh XLF files from g.xlf` to ensure the g.xlf file is updated correctly.**

#### NAB: Download Base App Translation files

Downloads Base App translations matching the target-language of the XLF files in the current workspace. The files downloaded consists of json files with a size of 5-10mb. The files are downloaded to the VS Code extension folder and should not be visible or otherwise affect your workspace. _This feature is a preview and will likely be removed in the future to be handled in the background where needed_.

#### NAB: Match Translations From Base Application

Downloads and uses Base App translations matching the target langugage of translation files. Provides suggestions prefixed with `[NAB: SUGGESTION]` on untranslated trans-units where the source string is found in Base App.

Intended workflow:

- `NAB: Refresh XLF files from g.xlf (*optional*)`
- `NAB: Match Translations From Base Application`

#### NAB: Create translation XLF for new language

Creates and opens a new translation file for selected target language with the option to match translations from BaseApp to get you going. The new translation file is saved as `<app-name>.<language-code>.xlf` in workspace translation folder. Note that there is no validation of the new target language code.
![Create translation XLF for new language](images/gifs/CreateTranslationXlfNewLanguage.gif)

#### NAB: Create XLF with selected Source Language

Creates a new XLF file using translations from one language as the source and another as the target language. This feature is particularly useful when you need to translate between two non-English languages.

**Workflow:**

1. Select a source language XLF file (must contain completed translations)
2. Select a target language XLF file
3. A new XLF file is created with the source language texts as sources and target language entries as targets

Only translation units that are properly translated (not in need of review) in the source file are included. The target states from the target file are preserved in the new file.

After performing translations on this new file, use `NAB: Import Translations by Id` to update the original target language file with your translations.

This function respects the `NAB.SkipTranslationPropertyForLanguage` setting.

#### NAB: Import Translations by Id

Updates an XLF file with translations from another XLF file, matching translation units by their `id` attribute.

**Workflow:**

1. Select the source XLF file containing the translations to import
2. Select the target XLF file to update
3. Translation units are updated if:
   - The `id` exists in both files
   - The target text differs between the files

This command is designed to work with files created by `NAB: Create XLF with selected Source Language`, allowing you to bring translations from an intermediate file back into your main translation files.

#### Show translations on hover

To make it easier to see the different translations of a translated text in the AL Code, as captions, labels etc, you can hover over the text to get a list of the different translations. Each translation links to the translation inside the XLF file. The setting `NAB.EnableTranslationsOnHover` enables and disables this feature. It is enabled by default.

It is recommended to disable this feature on workspaces with very large XLF files, since it can slow down the system significantly.

### NAB-XLF-Translator Agent

NAB AL Tools includes the **NAB-XLF-Translator agent**, a specialized AI assistant designed specifically for translating Business Central AL XLF localization files. This agent leverages all the Language Model Tools described above to provide a comprehensive, automated translation workflow.

#### Features

- **Automated App Discovery**: Intelligently identifies AL applications in your workspace that support XLF translations by checking app.json files for the "TranslationFile" feature
- **Language Code Recognition**: Automatically derives target language codes from XLF filenames (e.g., `MyApp.da-DK.xlf` → Danish)
- **Structured Translation Workflow**: Follows a systematic process from AL compilation to final translation verification
- **Glossary Integration**: Automatically applies both built-in Business Central glossaries and local project-specific glossaries to ensure terminology consistency
- **Quality Controls**: Preserves placeholders (%1, %2, %3), XML tags, and formatting while respecting character limits
- **Batch Processing**: Efficiently processes translations in batches with automatic progress tracking
- **Continuous Operation**: Works without interruption until all translations are complete

#### Agent Skills

The agent's workflow knowledge is implemented as [VS Code Agent Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills):

- `xlf-tooling-fundamentals` — shared app discovery, language code derivation, translation tone, and technical preservation rules (not user-invocable; always loaded alongside the skills below)
- `translate-xlf-files` — the full translation workflow
- `review-xlf-files` — the batch review workflow
- `manage-glossary` — the glossary create/add-language/review/validate workflow

Because these are standard Agent Skills, they can be auto-discovered by Copilot based on your request, invoked directly as slash commands (e.g. `/translate-xlf-files`) from any chat session, or invoked indirectly through the `translateXlfFiles`, `reviewXlfFiles`, and `manageGlossary` prompt files described below, which additionally switch to the NAB-XLF-Translator agent persona.

#### Usage

The NAB-XLF-Translator agent is available through VS Code's Chat feature and can be invoked using the `/translateXlfFiles` prompt file or by using the NAB-XLF-Translator agent directly in GitHub Copilot Chat.

**Getting Started:**

1. Open any file from the AL application you want to translate (to establish app context)
2. Use the `/translateXlfFiles` prompt or directly use the agent with your translation request
3. The agent will guide you through app selection (if multiple apps are available) and automatically handle the complete translation workflow

#### Workflow Overview

The agent follows this structured approach:

1. **App Context**: Ensures proper AL application context is established
2. **Build**: Compiles the AL application to generate updated .g.xlf files
3. **Initialization**: Syncs XLF files and loads glossaries for terminology consistency
4. **Batch Translation**: Processes untranslated texts in manageable batches (typically 100 texts)
5. **Quality Assurance**: Validates translations maintain placeholders, formatting, and character limits
6. **Completion**: Verifies all texts are translated and provides summary statistics

**Benefits:**

- Reduces manual translation workflow overhead
- Ensures consistent terminology across all translations
- Maintains Business Central UI standards and formatting requirements
- Provides transparent progress tracking and error handling
- Scales efficiently from single files to entire application suites

#### Integration with translateXlfFiles Prompt

The extension includes a `translateXlfFiles` prompt file that provides an intuitive interface for working with the NAB-XLF-Translator agent. The prompt itself only switches to the agent and invokes the `translate-xlf-files` skill, which holds the actual workflow instructions for app discovery, orchestration, and quality standards.

This prompt will:

1. Switch to the NAB-XLF-Translator agent
2. Invoke the `translate-xlf-files` skill
3. Identify the AL application context, if not already established
4. Build your AL application to generate the latest .g.xlf file
5. Refresh the target XLF file to sync with any code changes
6. Load relevant glossaries (both built-in and local)
7. Process translations in batches, applying glossary terms and quality checks
8. Save all translations with appropriate states
9. Provide a final summary of completed translations

**Example Usage:**

```
/translateXlfFiles
```

You can also specify which languages to translate:

```
/translateXlfFiles Swedish
```

Or add translations for new languages:

```
/translateXlfFiles add Danish
```

#### Integration with reviewXlfFiles Prompt

The extension also includes a `reviewXlfFiles` prompt file that helps review translations that need approval in XLF files. The prompt switches to the NAB-XLF-Translator agent and invokes the `review-xlf-files` skill to handle translations marked with states like 'needs-review-translation' or 'needs-review-adaptation'.

This prompt will:

1. Switch to the NAB-XLF-Translator agent
2. Invoke the `review-xlf-files` skill
3. Identify the AL application context
4. Retrieve translations that need review (filtering by state)
5. Review each translation for accuracy, consistency, and quality
6. Update translations with appropriate states based on the review
7. Provide a summary of reviewed translations

**Example Usage:**

```
/reviewXlfFiles
```

You can also specify which languages to review:

```
/reviewXlfFiles Norwegian and Danish
```

#### Integration with manageGlossary Prompt

The extension includes a `manageGlossary` prompt file that helps you create and manage project-specific glossary files. The prompt switches to the NAB-XLF-Translator agent and invokes the `manage-glossary` skill to ensure consistent terminology across your translations by creating local glossary.tsv files that override built-in Business Central glossary terms.

This prompt will:

1. Switch to the NAB-XLF-Translator agent
2. Invoke the `manage-glossary` skill
3. Identify the AL application context and Translations folder
4. Create or update a glossary.tsv file in the correct TSV format
5. Add or modify terminology entries for specified languages
6. Validate the file format and language codes
7. Provide guidance on glossary structure and usage

**Example Usage:**

Create a new glossary:

```
/manageGlossary
```

Add specific terms to an existing glossary:

```
/manageGlossary add Danish translation for "Customer Ledger Entry"
```

Add a new language column to existing glossary:

```
/manageGlossary add Norwegian to glossary
```

Review and validate the current glossary:

```
/manageGlossary review the glossary file
```

The glossary.tsv file format uses:

- First column: en-US (source language)
- Last column: Description (optional)
- Columns in between: language codes (da-DK, sv-SE, etc.)
- First line: ISO language codes as headers

Local glossary terms always take precedence over built-in Business Central glossary terms, allowing you to enforce project-specific terminology standards.

### Language Model Tools

NAB AL Tools provides several Language Model Tools that can be used with GitHub Copilot Chat or other AI assistants that support VS Code Language Model Tools. These tools are designed to enhance translation workflows by enabling AI assistants to interact with XLF files.

> **Note:** These Language Model Tools are currently in preview and their functionality or API may change in future releases.

These Language Model Tools make it possible to create AI-assisted translation workflows, where an AI assistant can help identify untranslated text, suggest translations based on existing translations, and update XLF files accordingly.

#### buildAlPackage

Builds AL projects and returns comprehensive error diagnostics with source code context. This tool addresses the limitation of the `al_build` tool which only returns generic "Build failed" messages without specific error details.

**Key Features:**

- **Detailed Error Information**: For each compilation error, provides:

  - File path where the error occurred
  - Line and column numbers (1-based)
  - Error code (e.g., AL0104)
  - Descriptive error message
  - Source code context (5 lines before and after the error)
  - Error line marked with `>>>` prefix
  - `isMainApp` field to distinguish main app errors from dependency errors

- **Comprehensive Diagnostics**: Captures errors from:

  - All `.al` source files
  - `app.json` configuration files
  - Both main application and dependencies

- **Build Result**: Returns a JSON object containing:
  - `buildSuccess`: Boolean indicating if compilation succeeded (true only when no errors exist; warnings don't affect build success)
  - `errorCount`: Total number of errors found
  - `warningCount`: Total number of warnings found
  - `diagnostics`: Array of detailed diagnostic objects (includes both errors and warnings)

**Usage Example:**

```json
{
  "buildSuccess": false,
  "errorCount": 2,
  "warningCount": 0,
  "diagnostics": [
    {
      "filePath": "D:\\path\\to\\MyFile.al",
      "line": 137,
      "column": 83,
      "severity": "Error",
      "code": "AL0104",
      "message": "Syntax error, ')' expected",
      "sourceContext": "    132: procedure MyProcedure()\n    133: var\n    134:     Customer: Record Customer;\n    135: begin\n    136:     if Customer.Get('12345') then\n>>> 137:         Message('Customer name: %1', Customer.Name;\n    138: end;\n    139:\n    140: procedure AnotherProc()\n    141: begin\n    142:     // code",
      "isMainApp": true
    }
  ]
}
```

**Parameters:**

- `appJsonPath`: The absolute path to the app.json file of the AL project to build (required)

**Typical Workflow:**

1. AI assistant calls `buildAlPackage` with the path to app.json
2. Tool verifies AL extension is installed and activated
3. Tool automatically opens and focuses the app.json file (required by AL extension)
4. Executes `al.package` command to compile the project
5. Waits 2 seconds for diagnostics to be published (AL extension publishes diagnostics asynchronously)
6. Collects all compilation diagnostics from VS Code
7. Returns detailed error information with source code context

> **Technical Note:** The tool includes a 2-second delay after compilation to ensure the AL extension has published all diagnostics. This delay is acceptable for LLM usage where diagnostic accuracy is more important than immediate response time.

**Use Cases:**

- **Translation Workflows**: Validate that the AL project compiles before starting translation work
- **Build Diagnostics**: Provide LLMs with detailed error context to diagnose and suggest fixes
- **CI/CD Integration**: Can be used by AI assistants to verify build status in automated workflows
- **Error Analysis**: Enable LLMs to understand compilation failures and provide targeted solutions

> **Note:** This tool exists because the `al_build` tool does not return error information. This tool may be deprecated once `al_build` is improved to provide detailed error diagnostics.

#### refreshXlf

Refreshes a XLF language file using a generated XLF file (g.xlf). This tool performs similar functions to the "NAB: Refresh XLF files from g.xlf" command but can be directly invoked by AI assistants.

- Preserves existing translations while adding new translation units
- Maintains the state of translated units
- Sorts the file according to the g.xlf structure
- Returns a JSON object summarizing the refresh, including `fileName`, `insertedTranslations`, `removedTranslations`, `updatedSources`, `updatedNotes`, `removedNotes`, `updatedMaxWidths`, `addedSuggestions`, `untranslatedCount` (texts still needing translation after the refresh), and `needsReviewCount` (texts flagged for review after the refresh)

#### getTextsToTranslate

Retrieves untranslated texts from a specified XLF file. This tool helps identify which texts need translation by returning an envelope object containing:

- `sourceLanguage`: Source language code (top-level)
- `totalUntranslatedCount`: Total number of untranslated texts in the file
- `returnedCount`: Number of texts returned in this batch (useful for pagination)
- `texts`: Array of translation objects with:
  - Unique identifier for each translation unit
  - Source text to be translated
  - Maximum character limit (if applicable)
  - Contextual comments (explaining placeholders like %1, %2, %3)
- Supports `outputFormat` parameter (ChatTools only) to select JSON or TSV output

#### getTranslatedTextsMap

Retrieves previously translated texts from a specified XLF file, wrapped in an envelope with `sourceLanguage` at the top level. This tool helps maintain translation consistency by:

- Providing access to existing translations
- Allowing reference to previously translated terminology and phrases
- Supporting translation between similar languages via an optional source language file
- Supports `sampling` parameter (ChatTools only): when `sampling="even"`, selects evenly-spaced entries across the full translation map instead of returning the first N entries, providing better vocabulary coverage. When `sampling="even"`, any `offset` value is ignored
- Supports `outputFormat` parameter (ChatTools only) to select JSON or TSV output

#### getTranslatedTextsByState

Retrieves translations filtered by state from a specified XLF file, wrapped in an envelope with `sourceLanguage` at the top level. This tool allows you to query translations based on their state (such as 'needs-review', 'translated', 'final', or 'signed-off') by returning:

- `sourceLanguage`: Source language code (top-level)
- `items`: Array of translation objects with:
  - Unique identifier for each translation unit
  - Source text and its translated target
  - Current translation state
  - Review reason (if available, explaining why a translation needs review)
  - Maximum character limit (if applicable)
  - Contextual comments (explaining placeholders like %1, %2, %3)

This tool is particularly useful for focusing on translations in specific states during the review process or when generating reports.

#### saveTranslatedTexts

Writes translated texts to a specified XLF file. This tool enables efficient updating of XLF files with:

- Support for batch translation updates
- Preservation of the XLIFF format integrity
- Targeted updates to only specified translation units
- Ability to set translation states ('needs-review-translation', 'translated', 'final', 'signed-off')
- Returns a JSON object summarizing the save: `fileName`, `savedCount` (translation units explicitly saved from the input), `propagatedCount` (additional units automatically updated because they shared the same source text), and `targetLanguage`

#### createLanguageXlf

Creates a new XLF file for a specified target language based on a generated XLF file (g.xlf).

- Streamlines localization workflow by creating translation-ready XLF files
- Optionally pre-populates with matching translations from Microsoft's base application
- Supports any Business Central language code
- Generated file follows standard XLIFF format and is ready for translation workflows
- Returns a JSON object containing `numberOfMatches` (translations matched from the base app, if enabled) and `targetXlfFilepath` (path to the newly created XLF file)

This tool takes a generated XLF file path, target language code, and optional base app matching settings to create a new XLF file ready for translation.

#### getTextsByKeyword

Searches source or target texts in an XLF file for a given keyword or regular expression and returns matching translation units, wrapped in an envelope with `sourceLanguage` at the top level.

- By default, searches the `<source>` element and includes untranslated units
- When `searchInTarget` is true, searches only the `<target>` element and excludes untranslated units
- Useful for terminology reviews, ensuring consistency, and locating related units
- Supports case sensitivity toggle and regex-based searches
- Supports pagination with offset/limit (limit 0 returns all matches)

Returned fields include id, source text, target text (if available), translation state (if available), review reason, type/context, max length (if applicable), and comment.

#### getGlossaryTerms

Returns glossary terminology pairs from a built-in Business Central glossary for a target language (with optional source language, default en-US). Optionally merges with a local project-specific glossary where local terms override built-in terms.

- Use before/during translation to enforce consistent terminology
- Helpful for automated suggestion validation and QA review workflows
- Default output format is TSV (tab-separated values) with columns: `source`, `target`, `description`. Use `outputFormat: "json"` (ChatTools only) to get JSON format.
- Supports local glossary files (TSV format) for project-specific terminology that takes precedence over built-in terms

**Local Glossary Format**: The local glossary file must be a TSV (Tab-Separated Values) file with:

- First column: en-US (source language, typically)
- Last column: Description (optional, can be omitted)
- Columns in between: language codes (e.g., da-DK, sv-SE, etc.)
- First line: ISO language codes as headers

Example:

```tsv
en-US	da-DK	sv-SE	Description
Item	Artikel	Artikel	Our preferred translation
Custom Term	Brugerdefineret	Anpassad term	Project-specific term
```

Create an issue on https://github.com/jwikman/nab-al-tools/issues if you have suggestions for additional glossary terms.

#### openFile

Opens and focuses a file in the VS Code editor. This tool provides navigation capabilities within the editor and is useful for guiding users to specific locations in their codebase during development workflows.

**Key Use Case**: Many VS Code tools and commands operate on the currently focused file, including the AL extension's build tool (`ms-dynamics-smb.al/al_build`) and other language-specific tools. The `openFile` tool enables AI assistants to establish the proper file context before invoking these file-dependent tools, creating powerful automated workflows.

**Typical Workflow Pattern**:

1. Use `openFile` to focus a specific file (e.g., an AL source file, configuration file, or project file)
2. Invoke other tools that operate on the currently focused file (e.g., build tools, formatters, analyzers)

- Accepts file paths (absolute or relative to workspace)
- Supports optional line number and column positioning for precise navigation
- Focuses existing tabs when the file is already open, or creates new tabs as needed
- Handles both workspace-relative and absolute file paths
- Returns clear error messages for non-existent files or workspace issues
- Returns a JSON object on success: `success`, `filePath`, `wasAlreadyOpen`, and (when a line was provided) `line` and `column`

**Parameters:**

- `filePath`: The path to the file to open (required)
- `line`: Optional line number to navigate to (1-based)
- `column`: Optional column number to navigate to (1-based, requires line)

This tool is particularly useful when AI assistants need to guide users to specific code locations, open files for editing, or set up the proper file context for subsequent tool invocations.

### MCP Server

NAB AL Tools also provides an MCP (Model Context Protocol) server that exposes the same core tools listed under Language Model Tools. This lets MCP-compatible clients use the translation workflow tools outside of VS Code chat integrations.

- The MCP server offers the same endpoints as above (refreshXlf, getTextsToTranslate, getTranslatedTextsMap, getTranslatedTextsByState, saveTranslatedTexts, createLanguageXlf, getTextsByKeyword, getGlossaryTerms)
- Note: MCP tools may differ in supported parameters and output formats compared to ChatTools. See MCP_SERVER.md for exact MCP schemas and output formats
- To view server status, configuration, and usage details in VS Code, run: “NAB: Show MCP Server Information”
- For the complete MCP tool reference and payload schemas, see MCP_SERVER.md

### Documentation

#### NAB: Generate External Documentation

Generates documentation that is intended to be used as an external documentation. I.e. to be read by someone that wants to extend the app by API, Web Services or with an extension. The documentation is created as [markdown](https://en.wikipedia.org/wiki/Markdown) files. The markdown files could be transformed to html files with the help of [DocFx](https://dotnet.github.io/docfx/) or other tools.

The content is generated from the AL code and the [XML Comments](https://docs.microsoft.com/dynamics365/business-central/dev-itpro/developer/devenv-xml-comments) that are written in the AL code.

The following XML Comments are currently supported

- `<summary>`
- `<param>`
- `<returns>`
- `<remarks>`
- `<example>`

The following formatting tags are currently supported

- `<para>`
- `<b>`
- `<i>`
- `<c>`
- `<code>`

The first line in the summary tag for object, fields, actions, parts, procedure or event are used for all objects, procedures or events overview pages in the documentation.

There are three types of files that are created with their own index page. The different index files will only be created if there are any objects of that type.

- "Public Objects" - Objects that has either public procedures or public events. Can be Codeunits, Tables, Table Extensions, Pages, Page Extensions, Enums or Interfaces.
- "API" - API Pages and API Queries
- "Web Services" - Pages or Codeunits that are published as Web Services through a webservices.xml file

Several settings exists for customizing the documentation:

- `NAB.TooltipDocsFilePath` - When creating ToolTip documentation, this setting specifies the path and filename of the md file that should be used. Both absolute and relative (to the current workspace folder) can be used.
- `NAB.GenerateTooltipDocsWithExternalDocs` - When creating external documentation, this setting specifies if the ToolTip file should be created as well.
- `NAB.DocsRootPath` - When creating external documentation, this setting specifies where all md files will be created. Both absolute and relative (to the current workspace folder) can be used.
- `NAB.CreateTocFilesForDocs` - When creating external documentation, this setting specifies if TOC (table of contents) files should be created.
- `NAB.documentation.output.indexFile` - When creating external documentation, this setting specifies if an index.md file should be created with links to other pages. The setting `NAB.CreateTocFilesForDocs` must be enabled for this to work.
- `NAB.documentation.output.indexFilePath` - When creating the index file, this setting specifies the name and path of the index file. By default the file will be named index.md and placed in the root of the Docs folder (specified by the NAB.DocsRootPath setting). The path must be relative to the Docs folder and must include the filename.
- `NAB.documentation.output.indexFileDepth` - When creating the index file for external documentation, this setting specifies the number of levels for the links.
- `NAB.documentation.api.IncludeDataType`: When creating external documentation, this setting specifies if the data types of fields on API pages should be included. The Data Type will only be available if the field source is a table field or a global variable.
- `NAB.documentation.yamlTitle.enabled`: When creating external documentation, this setting specifies if a title should be created in a Yaml Header in each generated md file.
- `NAB.documentation.yamlTitle.prefix`: When creating external documentation, this setting specifies a prefix to the YAML title created in the Yaml Header in each generated md file. This settings is only used if the `NAB.documentation.yamlTitle.enabled` setting is enabled. The special containers `{appName}`, `{publisher}` and `{version}` can be used in this setting, they will be replaced by the values from app.json when the title is created.
- `NAB.documentation.yamlTitle.suffix`: When creating external documentation, this setting specifies a suffix to the YAML title created in the Yaml Header in each generated md file. This settings is only used if the `NAB.documentation.yamlTitle.enabled` setting is enabled. The special containers `{appName}`, `{publisher}` and `{version}` can be used in this setting, they will be replaced by the values from app.json when the title is created.
- `NAB.RemoveObjectNamePrefixFromDocs` - When creating external documentation, this setting will remove the specified prefix from the md files. I.e. if your objects are prefixed with \"ABC \", you set this setting to \"ABC\" and that will be removed from the object names in the md files.
- `NAB.DocsIgnorePaths` - When documentation are created from al files, the files that matches the patterns specified in this setting will be ignored. The paths should use glob pattern.
- `NAB.GenerateDeprecatedFeaturesPageWithExternalDocs` - When creating external documentation, this setting specifies if a page with public obsoleted objects/procedures/controls should be created.
- `NAB.CreateInfoFileForDocs` - When creating external documentation, this setting specifies if an info.json file should be created. This file will contain version info, creation date etc.
- `NAB.documentation.includeAllProcedures` - When creating external documentation, this setting specifies if all procedures should be included. If not enabled, only public procedures will be included.
- `NAB.IncludeTablesAndFieldsInDocs` - When creating external documentation, this setting specifies if all tables and fields should be included. If not enabled, only tables with public (or any, if `NAB.documentation.includeAllProcedures` is enabled) procedures will be included.
- `NAB.documentation.includeReports` - When creating external documentation, this setting specifies if Reports should be included. If not enabled, only Reports with public (or any, if `NAB.documentation.includeAllProcedures` is enabled) procedures will be included.
- `NAB.documentation.includeXmlPorts` - When creating external documentation, this setting specifies if XmlPorts should be included. If not enabled, only XmlPorts with public (or any, if `NAB.documentation.includeAllProcedures` is enabled) procedures will be included.
- `NAB.documentation.includeQueries` - When creating external documentation, this setting specifies if Queries should be included. If not enabled, only Queries with public (or any, if `NAB.documentation.includeAllProcedures` is enabled) procedures will be included.
- `NAB.CreateUidForDocs` - When creating external documentation, this setting specifies if an UID should be created in a Yaml Header in each generated md file. The UID can then be used for linking in DocFx.

#### NAB: Generate ToolTip Documentation

Generates a MarkDown (.md) file with the ToolTips for all Pages and Page Extensions. All fields and action are listed per object. Empty or missing ToolTips will be included.

Fields and Actions with captions will be included in the documentation. If there are no Caption on the Page Field, the function tries to retrieve the Caption from the Source Table. This only works for tables inside the workspace.

The following naming standard in the object descriptor of Page Extensions is required to retrieve the captions from the Table Extension if there are no explicit Caption on the page field:

Pattern: `pageextension [Object ID] "[Object Name]" extends "[Base Page]" // [Base Page Object Id] ([Base Table Object Id])`

Example: `pageextension 50000 "My Item Card" extends "Item Card" // 30 (27)`

The following PageTypes are ignored:

- API
- ConfirmationDialog
- HeadlinePart
- NavigatePage
- ReportPreview
- ReportProcessingOnly
- RoleCenter
- StandardDialog
- XmlPort

Two settings can be used to ignore specific Pages or Page Extensions:

- NAB.TooltipDocsIgnorePageExtensionIds
- NAB.TooltipDocsIgnorePageIds

#### Formatting of XML Comments

A few functions is added to help with formatting of XML Comments.

- `NAB: XML Comment - Format bold`
- `NAB: XML Comment - Format italic`
- `NAB: XML Comment - Format inline code`
- `NAB: XML Comment - Format code block`

### Command Line Interface

Some functions in this extension can be invoked from the command line with [Node.js](https://nodejs.org/).
This can for example be useful when you want to invoke a function from a pipeline.

#### Prerequisites

Download and install [Node.js](https://nodejs.org/en/). (Tested on v14.16)

Download the latest version of NAB AL Tools manually from GitHub or VSCode Marketplace and unzip to a temporary folder, or use [Get-LatestNABALTools.ps1](https://github.com/jwikman/nab-al-tools/blob/main/dev-tools/PowerShell/Get-LatestNABALTools.ps1) to automatically download and unzip.

#### CreateDocumentation.js

This function invokes the [NAB: Generate External Documentation](#nab-generate-external-documentation) function from the command line.

##### CreateDocumentation.js Usage

```nodejs
node .\extension\dist\cli\CreateDocumentation.js <path-to-al-app-folder> <path-to-output-folder> [<path-to-workspace.code-workspace>] [<path-to-tooltip-file>]
```

- \<path-to-al-app-folder> - The path to the folder where the app.json is located
- \<path-to-output-folder> - The path to the folder where the documentation should be created
- \[\<path-to-workspace.code-workspace>] - The path to the .code-workspace file that is used for the app. This parameter is optional.
- \[\<path-to-tooltip-file>] - The path to the tooltip md file that should be updated. This parameter is optional.

All settings for the NAB AL Tool is read from the .code-workspace file if it is provided.
If there are any settings in \<path-to-al-app-folder>\\.vscode\settings.json, they will overwrite any settings from the .code-workspace file.

##### CreateDocumentation.js Example

Execute this function on the app with the Workspace-file "C:\git\MyAppWorkspace\MyApp.code-workspace", the source for the app in "C:\git\MyAppWorkspace\App" (the folder containing the app.json file) and the documentation files should be created in the folder "C:\Docs\MyApp\reference". The tooltip file that should be updates is called "C:\Docs\MyApp\tooltips.md":

```nodejs
node .\extension\dist\cli\CreateDocumentation.js "C:\git\MyAppWorkspace\App" "C:\Docs\MyApp\reference" "C:\git\MyAppWorkspace\MyApp.code-workspace" "C:\Docs\MyApp\tooltips.md"

```

#### RefreshXLF.js

This function invokes [NAB: Refresh XLF files from g.xlf](#nab-refresh-xlf-files-from-gxlf) and optionally [NAB: Update g.xlf](#nab-update-gxlf-️-experimental) from command line.

##### RefreshXLF.js Usage

```nodejs
node .\extension\dist\cli\RefreshXLF.js <path-to-al-app-folder> [<path-to-workspace.code-workspace>] [--update-g-xlf] [--fail-changed] [--github-message] [--check-only]
```

- \<path-to-al-app-folder> - The path to the folder where the app.json is located
- [\<path-to-workspace.code-workspace>] - Optional path to the .code-workspace file for additional settings. Can be placed before or after flags.
- --update-g-xlf - Updates g.xlf from .al files before refreshing target files ([NAB: Update g.xlf](#nab-update-gxlf-️-experimental)). Cannot be used with `--check-only`.
- --fail-changed - Fails job if any changes are found (exit code 1).
- --github-message - Formats output as GitHub Actions workflow commands (::warning:: and ::error::). Disables timestamps and formats messages for CI/CD integration. With `--check-only`: simplified output. Without: detailed output with statistics.
- --check-only - Performs read-only validation without modifying any XLF files. Reports translation status but makes no changes. Ideal for CI/CD verification, pre-commit hooks, and pull request validation. Cannot be used with `--update-g-xlf`.

##### RefreshXLF.js Examples

**Basic refresh with change detection:**

```nodejs
node .\extension\dist\cli\RefreshXLF.js "C:\\git\\MyAppWorkspace\\App" --fail-changed --update-g-xlf
```

**GitHub Actions integration:**

```nodejs
node .\extension\dist\cli\RefreshXLF.js "C:\\git\\MyAppWorkspace\\App" --github-message --fail-changed
```

**With workspace file:**

```nodejs
node .\extension\dist\cli\RefreshXLF.js "C:\\git\\MyAppWorkspace\\App" "C:\\git\\MyAppWorkspace\\MyApp.code-workspace" --update-g-xlf
```

**Check-only mode (CI/CD validation):**

```nodejs
node .\extension\dist\cli\RefreshXLF.js "C:\\git\\MyAppWorkspace\\App" --check-only --github-message --fail-changed
```

### Other Features

#### NAB: Suggest ToolTips

Inserts a ToolTip stub on page fields and actions. The stub will be commented out and needs to be reviewed, updated and un-commented manually.

This function only works when you're in a file that has a Page och Page extension object.

The suggestion will copy ToolTips from any page with the same SourceTable by matching the control type, name and value.

- If it's a field we're matching with fields with the same name and value
- If it's an action we're matching with actions with the same name.

No ToolTips will be added on fields on NavigatePages or API pages

#### NAB: Show next suggested ToolTip

Shows the next ToolTip stub in the current Page or PageExtension. Default shortcut Ctrl+Alt+P

#### NAB: Uninstall dependent apps

Uninstalls dependent apps through PowerShell. Useful if you cannot install your app due to dependencies.

Only works for local installations, not Docker, not SaaS Sandbox.

#### NAB: Sign app file

Sign the app file (matching your current app.json). You must first have the Code Signing Certificate installed in the Current User Personal Store (Cert:\CurrentUser\My if you're importing with PowerShell).

#### NAB: Deploy and Run TestTool without Debugger

Useful if you're using a separate app as a test app

Requirements:

- Must be using a workspace
- The main app's workspace folder must be called "App"
- The test app's workspace folder must be called "TestApp"

When this command is executed, VSCode...

- Updates the launch.json in both App and TestApp to only contain the first configuration (the original launch.json is copied to ".vscode\\launch_bak.json) to avoid the prompt
- Uninstalls all dependent apps (of your main app)
- Build and deploy Main App
- Build and deploy Test App
- Uses the first configuration in the launch.json of the TestApp to eventually launch the web client, without debugging. Tip: Configure this to run page 130401!
- Restores the original launch.json

#### NAB: Deploy and Run TestTool with Debugger

The same feature as above, but with debugging

#### NAB: Edit Xliff Document

Opens XLF-files for editing in a webview.

With the goal of reducing the clutter of XML files this feature is built for translators or non-developers in mind. Command available from right clicking a XLF-file and command palette.

Keyboard navigation:

- `Arrow Up` / `Arrow down` moves focus between lines.
- `F8` copies the target text from the line above.
- `TAB` focus is moved between the target textarea and the complete checkbox and then the next line.
- `Space` can be used to toggle the complete checkbox when it's in focus.

![Edit Xliff Document](images/gifs/XliffEditorUsage.gif)

#### Suppress diagnostics with pragma (Code Actions)

When enabled (via `NAB.EnableCodeActions`, disabled by default), a lightbulb is offered for any AL diagnostic that has a rule code and a severity below Error (analyzer diagnostics from CodeCop, AppSourceCop, PTECop, UICop, LinterCop, etc.). This is useful for grandfathering existing violations on a legacy app without disabling the rule globally, so new code is still checked.

Three quick-fix actions are offered per diagnostic:

- **NAB: Suppress `<code>`** — wraps just this occurrence in `#pragma warning disable`/`restore`.
- **NAB: Suppress `<code>` in this file** — wraps every occurrence of that code in the current file. Occurrences on the same or nearby lines are merged into a single `disable`/`restore` block instead of one pair per instance (controlled by `NAB.PragmaSuppressionMergeGap`).
- **NAB: Suppress `<code>` in this app** — same, but scoped to every file already analyzed for the currently loaded app. Since VS Code only exposes diagnostics for analyzed files, this checks that `al.backgroundCodeAnalysis` is set to `"Project"` first and warns (with the option to proceed anyway) if it isn't.

Actions are prefixed with "NAB: " (like this extension's commands) so they're not confused with similar code actions from the AL Language extension or other analyzers.

Each suppression requires picking a justification: `TODO` (inserted as `TODO: Fix <code>`), `By design`, `Legacy code`, `False positive`, or `Custom` (free text). `By design` and `False positive` are only offered for the single-occurrence action, since they imply a per-instance judgment call. The justification is inserted as a trailing comment on the `disable` line, so suppressions stay documented and greppable, e.g.:

```al
#pragma warning disable PC0030 // TODO: Fix PC0030
SomeRecord.SetLoadFields(SomeRecord.Field1);
#pragma warning restore PC0030
```

### NAB: Export Translations to .csv

Exports translation units (`trans-unit` elements) from a selected XLF file as tab separated values.

**Steps:**

1. Run `NAB: Export Translations from .csv` from command palette.
2. Select which XLF files to export, one or more needs to be selected.
3. File is exported.

**Remarks:**

- Export path:
  - If a path is set for setting `NAB.XliffCSVExportPath` that path is used. Otherwise it defaults to the Translation folder.
- Exported file name: `[App Name].[Language].csv`
- Separator: `\t` (TAB)
- EOL: `\r\n` (CRLF)

**Column order**:

1. Trans unit Id \*
2. Source \*
3. Target \*
4. Developer Note
5. Max Length
6. Comment (this will be empty, used for commenting changes in Excel later on)
7. Xliff Generator Note
8. NAB AL Tool Note
9. State
10. State Qualifier

\* required column.

#### Example

```xml
<xliff>
<file datatype="xml" source-language="en-US" target-language="sv-SE" original="AlTestApp">
    <body>
      <group id="body">
        <trans-unit id="Table 2328808854 - NamedType 12557645" size-unit="char" maxwidth="50" translate="yes" xml:space="preserve">
          <source>This is a test</source>
          <target state="final" state-qualifier="exact-match">Detta är ett test</target>
          <note from="Developer" annotates="general" priority="2">Some kind of Dev note</note>
          <note from="Xliff Generator" annotates="general" priority="3">Table MyTable - NamedType TestErr</note>
          <note from="NAB AL Tool Refresh Xlf" annotates="general" priority="3">Source has been modified.</note>
        </trans-unit>
        <trans-unit id="Page 2931038265 - NamedType 12557645" size-unit="char" translate="yes" xml:space="preserve">
          <source>Cool</source>
          <target>Sval</target>
          <note from="Developer" annotates="general" priority="2"/>
          <note from="Xliff Generator" annotates="general" priority="3">Page MyPage - NamedType TestErr</note>
        </trans-unit>
      </group>
    </body>
  </file>
</xliff>
```

is exported to

```csv
Id    Source    Target    Developer    Max Length    Comment    Xliff Generator Note    NAB AL Tool Refresh Xlf    State    State Qualifier
Table 2328808854 - NamedType 12557645    This is a test    Detta är ett test    Some kind of Dev note    50        Table MyTable - NamedType TestErr    Source has been modified.    final    exact-match
Page 2931038265 - NamedType 12557645    Cool    Sval                Page MyPage - NamedType TestErr
```

### NAB: Export Translations to .csv (Select columns and filter)

The same feature as [NAB: Export Translations to .csv](#nab-export-translations-to-csv) but you choose the columns to include in the exported file. `Id`, `Source` and `Target` are always exported and thus not selectable in the quick pick. A filter option of `All` and `In need of review` is also available.

### NAB: Import Translations from .csv

Imports and updates targets in translation units (`trans-unit` elements) of selected XLF file from a .csv file.

If the the app is configured to use an external translation tool (i.e. working with Target State attribute): Use the setting `NAB.Xliff CSV Import Target State` to configure how Target State should be handled during import. There are basically three type of options: Leave the State as-is, update the State from the .csv file or set the State to a configured value for all modified targets.

**Requirements of the .csv file:**

1. Column order must match the exported column order of `NAB: Export Translations to .csv`.
1. The columns in the .csv file must be separated by tabs.
1. The values in the `Id` and `Source` columns must not be modified from the exported values.

**Steps:**

1. Run `NAB: Import Translations from .csv` from command palette.
2. Select which XLF file to update.
3. Select .csv file to import.
4. File is imported, any changed target values are updated and the number of updated translation units is shown in an information box.

### NAB: Create PermissionSet for all objects

Creates a new AL file with a PermissionSet object. This PermissionSet object
includes all objects in the current workspace folder. All objects are added with
the "X" permissions. All tables are also added as TableData with "RIMD" permissions.

### NAB: Convert to PermissionSet object

Converts a PermissionSet defined in XML into a PermissionSet object.

- The user is prompted to supply a prefix that will be used for the object names. The default value is fetched from the first `mandatoryAffixes` in the AppSourceCop.json, if available.
- The prefix is added to the old RoleID as a suggested Name for the new PermissionSet object.
- The old RoleName is added as a suggested Caption for the new PermissionSet object.
- The Name and Caption is editable before conversion starts.
- Some validation tests are being done on the provided names and captions.
  - Max length
  - Non-empty
  - Some illegal characters
  - etc.
- After the PermissionSet objects has been created, the old Xml PermissionSet files are deleted.
- An upgrade codeunit is created that maps the usage of the old Xml PermissionSet to the new PermissionSet object.

### NAB: Renumber AL objects

Renumbers all AL objects in the currently open project according to the idRanges in app.json.

### NAB: Create AL Project from Template

_This is currently released as a "public preview" feature, and the functionality or naming can be changed._

`NAB: Create AL Project from Template (preview)` uses a template settings file (named `al.template.json`) to create an AL Project from a Template Project. The user is prompted to supply input values that is used when converting the template files to the AL Project.

The `al.template.json` supports a few features:

- Perform "Search & Replace" within files
- Rename files
- Create xlf files
- [Post Conversion Tasks](#post-conversion-tasks)

The features to rename files and "Search & Replace" supports a text transformation feature. If more than one transformation is configured, they will be applied one at a time, top down.

The following transformations are currently supported:

- RemoveSpaces (Just removes all spaces)
- CamelCase (<https://en.wikipedia.org/wiki/Camel_case>)
- KebabCase (<https://en.wikipedia.org/wiki/Letter_case#Kebab_case>)
- LowerCase (all lowercase)
- SnakeCase (<https://en.wikipedia.org/wiki/Letter_case#Snake_case>)
- StartCase (<https://en.wikipedia.org/wiki/Letter_case#Stylistic_or_specialised_usage>)
- UpperCase (ALL UPPERCASE)

#### Post Conversion Tasks

A post conversion task runs a specified command in a task runner. Before execution the task runner checks if the command exists and either executes the command or throws an error.

The task runner excutes as the last step in the conversion process. As a way to have the tasks persist through reloads the TaskRunner always exports the task list to disk. Exported tasks will have a naming convention like `001.nab.taskrunner.json`. These files are deleted when executing the tasks. If a task would trigger a reload the TaskRunner will query the user to run remaining tasks upon activation.

To find and use a command contributed by an installed extension select the extension in the Extensions panel and look under the tab `Feature Contributions`.

Please note that if the command exists, the task runner will execute the command and offers no more control or validation than that.

### NAB: Report Issue

A shortcut to initate an issue with VS Code's Issue Reporter. The dialog will take you to a preview in GitHub before posting.

### Snippets

- Assign text variable with CopyStr
  - Since CodeCop rule AA0139 complains on possible overflow, we need to assign text variables with a CopyStr statement
- Test Codeunit
  - Inserts a stub Test Codeunit
- Test Function
  - Inserts a stub Test Function
- Test SendNotificationHandler
  - Inserts a generic SendNotificationHandler function
- Test MessageHandler
  - Inserts a generic MessageHandler function
- Test ConfirmHandler
  - Inserts a generic ConfirmHandler function
- Declare Dictionary
  - Define variable of type Dictionary
- Declare List
  - Define variable of type List
- Declare Enum value
  - Declare enum value with caption.
- GIVEN clause
  - A `[GIVEN]` comment for tests
- WHEN clause
  - A `[WHEN]` comment for tests
- THEN clause
  - A `[THEN]` comment for tests

## Extension Settings

This extension contributes the following settings:

- `NAB.LoadSymbols`: Specifies if symbols should be loaded from the .alpackages folder. This is used when documentation is generated, ToolTips are added etc.
- `NAB.PreserveOriginalAttribute`: When enabled, the 'original' attribute in translated XLIFF files will match the 'original' attribute from the source .g.xlf file (e.g., 'MyApp'). When disabled (default), the 'original' attribute will include the .g.xlf file extension (e.g., 'MyApp.g.xlf') for compatibility with Dynamics Translation Service. Enable this setting if you're using translation tools like Crowdin that require matching 'original' attributes between source and target files.
- `NAB.DetectInvalidTargets`: Enables detection of some common translation mistakes. Eg. same number of OptionCaptions, blank OptionCaptions and placeholders as `@1@@@@@@`, `#2########`, `%1`, `%2` etc . The detection will occur during Refresh Xlf. This setting is enabled by default. If any false positives are detected (the system says it is invalid, but in fact it is correct), please log an issue on GitHub and disable this feature until it's fixed.
- `NAB.MatchTranslation`: If enabled, the `NAB: Refresh XLF files from g.xlf` function tries to match sources in the translated xlf file to reuse translations. When `UseTargetStates` is disabled: A found match is prefixed with `[NAB: SUGGESTION]` for manual review, and if several matches are found, all are added as targets. When `UseTargetStates` is enabled: The first match is set as the target with state and state-qualifier set to indicate an exact match. Use `NAB: Find next untranslated text` (Ctrl+Alt+U) or `NAB: Find multiple targets in XLF files` to review suggestions. Activated by default.
- `NAB.MatchBaseAppTranslation`: If enabled, the `NAB: Refresh XLF files from g.xlf` function tries to match sources in the translated xlf file with translations from the BaseApplication. When `UseTargetStates` is disabled: A found match is prefixed with `[NAB: SUGGESTION]` for manual review, and if several matches are found, all are added as targets. When `UseTargetStates` is enabled: The first match is set as the target with state and state-qualifier set to indicate an exact match. Use `NAB: Find next untranslated text` (Ctrl+Alt+U) or `NAB: Find multiple targets in XLF files` to review suggestions. Disabled by default.
- `NAB.LanguageCodesInComments`: When configured, this activates a feature where the translations can be stored in comments in the AL code. The commens will then be used to populate the XLF files. This setting specifies a map between the three letter language used in the comments (eg. `SVE` for Swedish, as used in the old C/AL language) and the language code used in the XLF files (eg. `sv-SE` for Swedish).
- `NAB.RemoveTranslationCommentsAfterUse`: If enabled, the comments with translations in the AL code will be removed after the `NAB: Refresh XLF files from g.xlf` function has been executed. This is useful if you want to keep the AL code clean and only use the comments for initial translation. This setting is only applicable when `NAB.LanguageCodesInComments` is enabled.
- `NAB.AutoAcceptSuggestions`: If enabled, the `NAB: Refresh XLF files from g.xlf` function will automatically accept the first suggestion without the `[NAB: SUGGESTION]` prefix. This only applies when `UseTargetStates` is disabled. When `UseTargetStates` is enabled, the first match is always used automatically (controlled by the `NAB.SetExactMatchToState` setting). Disabled by default.
- `NAB.SetExactMatchToState`: Specifies that when working with the target state attributes (`NAB.UseTargetStates: true`) and this is set to a target state value, when executing the `NAB: Refresh XLF files from g.xlf` function and an exact match is found, the target state will be set to the configured state and the state-qualifier will be set to `exact-match`.
- `NAB.ClearTargetWhenSourceHasChanged`: If enabled, the target will be set to a blank value if the source has been changed when the `NAB: Refresh XLF files from g.xlf` function is being executed. The target state will be set to `needs-translation`. This is only applicable when `NAB.UseTargetStates` is enabled.
- `NAB.TranslationSuggestionPaths`: Supply any relative or absolute paths that contains xlf files that should be used when matching translations. The `NAB: Refresh XLF files from g.xlf` function will try to match any untranslated targets with targets in the xlf files in the provided folders that has matching target language.
- `NAB.ShowXlfHighlights`: If enabled, all translation tags (`[NAB: NOT TRANSLATED]`, `[NAB: REVIEW]` and `[NAB: SUGGESTION]`) will be highlighted ([Request 75](https://github.com/jwikman/nab-al-tools/issues/75)). Some common issues when writing targets manually is highlighted. Details found in [issue 71](https://github.com/jwikman/nab-al-tools/issues/71). Uses the style specified in `NAB.XlfHighlightsDecoration`.
- `NAB.XlfHighlightsDecoration`: Specifies the style that should be used to highlight inside xlf files.
- `NAB.UseTargetStates`: When enabled, the extension uses XLIFF target state attributes (like 'translated', 'needs-translation', etc.) instead of [NAB: *] tags. Enable this when working with external translation tools, Copilot-assisted translations, or any workflow that benefits from XLIFF state management.
- `NAB.ReplaceSelfClosingXlfTags`: Replaces self closing tags like `<tag/>` with a separate closing tag `</tag>`. Activated by default.
- `NAB.SearchReplaceBeforeSaveXliff`: Specifies if one or more Regular Expression Search & Replace should be performed on the XLF file before it is being saved to disk after being modified by this extension. Eg. this would affect the result after the `NAB: Refresh XLF files from g.xlf` has been executed.
- `NAB.SearchOnlyXlfFiles`: If enabled, the `NAB:Find Untranslated texts` function only searches \*.xlf files. Be aware of that the \*.xlf file filter remains in "Find in Files" after this command has been run. This should be enabled in large projects (as Base Application) for performance reasons.
- `NAB.RefreshXlfAfterFindNextUntranslated`: Specifies if `NAB: Refresh XLF files from g.xlf` should run when no more trans-units in need of action is found. This means that if the functions `NAB: Set Translation Unit to "..." (Ctrl+Alt+Q)` or `NAB: Find next untranslated text (Ctrl+Alt+U)` does not find any trans-units in need of action, the XLF files are automatically refreshed and the search is run again. This also means that you do not need to call `NAB: Refresh XLF files from g.xlf` explicit, just use the `Ctrl+Alt+U` shortcut to first refresh the XLF files and directly find the first trans-unit in need of action.
- `NAB.SigningCertificateName`: The name of the certificate used to sing app files. The certificate needs to be installed to the Personal store. For instructions on how to install the pfx certificate in the Personal Store, go to [Microsoft Docs](https://docs.microsoft.com/windows-hardware/drivers/install/importing-an-spc-into-a-certificate-store).
- `NAB.SignToolPath`: The full path to signtool.exe, used for signing app files. If this is not set the extension tries to find it on the default locations, if the signtool.exe is not found it tries to download and install signtool.
- `NAB.SigningTimeStampServer`: Setup any TimeStampServer to be used when signing app files, or just use the new default one: `http://timestamp.digicert.com`
- `NAB.Xliff CSV Export Path`: sets the export path for `NAB: Export Translations to .csv`. Default path for export is the Translation file directory.
- `NAB.Xliff CSV Import Target State`: Sets how the Target State property should be set when importing from a .csv file into a XLIFF file. Only the State of Targets that has been changed will get updated. This will setting will only be in effect when the setting `NAB.UseTargetStates` is enabled.
- `NAB.PreferLockedTranslations`: Specifies if `NAB: Refresh XLF files from g.xlf` should be opinionated about locked translations e.g. when both source and target consists of only whitespace.
- `NAB.TranslationFilenamePattern`: Specifies a filename pattern for the translation xliff files. This could be useful to change if the Translation folder contains translations for other apps.
- `NAB.ignoreMissingTransUnitsOnImport`: Specifies if missing translation units should be ignored when importing translations from a .csv file into a XLIFF file. If this is disabled, an error will be shown if a translation unit is missing in the XLIFF file.
- `NAB.importTranslationWithDifferentSource`: Specifies if translations with different source should be imported. If this is disabled, an error will be shown if a translation unit with a different source is found in the .csv file.
- `NAB.SkipTranslationPropertyForLanguage`: Specifies if one or more translation properties should be skipped for a specific language. This is useful when you do not want to translate a specific property for a specific language. For example, if you do not want to translate ToolTips or AboutTitle/AboutText in all languages. Use the `keepTranslated` property of this setting if you want to keep the translation unit if it is already translated, or if it gets a match from another translation from BaseApp, current xlf or any other configured source. When running the app in Business Central, if a translation in the current language is missing, the text from the g.xlf file is used as fallback. This setting is used when the `NAB: Refresh XLF files from g.xlf` function is executed.
- `NAB.EnableCodeActions`: Enables the "NAB: Suppress `<code>`" code actions (lightbulb) for AL diagnostics, which wrap the affected line(s) in `#pragma warning disable`/`restore`. Disabled by default. See [Suppress diagnostics with pragma (Code Actions)](#suppress-diagnostics-with-pragma-code-actions).
- `NAB.PragmaSuppressionMergeGap`: When running "NAB: Suppress `<code>` in this file" or "NAB: Suppress `<code>` in this app", diagnostics with the same rule code are merged into a single `#pragma warning disable`/`restore` block if they are no more than this many lines apart. `0` (default) means only strictly adjacent diagnostics (no gap) are merged.

## Contributing

You are always welcome to submit an issue on [GitHub](https://github.com/jwikman/nab-al-tools/issues) for enhancements and bugs. If you'd like to give it a swing yourself you can follow this little guide to get up and running: [How To Contribute](../CONTRIBUTING.md).

## Telemetry

Anonymous usage data is logged through Application Insights. This is very useful for the developers of this extension, since we can gain insights into what features are used and not. Only the extension's own feature usage and errors are collected. Telemetry can be disabled via the `NAB.EnableTelemetry` setting, and it also honors VS Code's global `telemetry.telemetryLevel` setting.

## Requirements

This extension requires the [Microsoft AL Language Extension](https://marketplace.visualstudio.com/items?itemName=ms-dynamics-smb.al "AL Language") to fully work.

## Limitations

NAB AL Tools does not support code that are commented with block comments (/\* ... \*/). Please use regular comments ( // ... ) instead.
There are handy keyboard shortcuts to comment/uncomment multiple lines, so there are no plans on adding support for block comments.

<!--
* [Visual Studio Code's Markdown Support](http://code.visualstudio.com/docs/languages/markdown)
* [Markdown Syntax Reference](https://help.github.com/articles/markdown-basics/)
-->
