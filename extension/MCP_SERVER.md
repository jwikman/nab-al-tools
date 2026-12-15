# NAB AL Tools MCP Server

## Overview

The NAB AL Tools MCP (Model Context Protocol) Server provides access to XLIFF translation management functionality for AL language development and Microsoft Dynamics 365 Business Central extensions. This server implements the same core translation tools as the VS Code extension's ChatTools, but in a standalone, command-line accessible format.

## Recent Updates - MCP Compliance & Best Practices

The MCP server has been updated to fully comply with the latest MCP best practices and documentation standards:

### Tool Annotations

All tools now include proper annotations following MCP specification:

- **Tool Annotations**: Each tool includes hints about behavior (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`)
- **Human-Readable Titles**: Clear, descriptive titles for UI display
- **Detailed Input Schemas**: Comprehensive parameter descriptions with validation rules
- **Error Handling**: Proper MCP error reporting with `isError: true` and detailed error messages

### Validation & Type Safety

- **Zod Schema Validation**: All inputs are validated using detailed Zod schemas with parameter limits
- **Type Safety**: Proper TypeScript interfaces ensure parameter consistency
- **Error Classification**: Distinguishes between validation errors and operational errors

### Architecture Improvements

- **Shared Core**: Uses the same `XliffToolsCore.ts` as VS Code extension for consistency
- **Settings Integration**: Properly loads AL project settings via `CliSettingsLoader`
- **VS Code Independent**: Core logic is completely independent of VS Code APIs

## Installation

The MCP server is available as a standalone npm package and can be used in multiple ways:

### Release Channels

The MCP server is published with two npm tags:

- **`latest`** (default): Stable releases that align with VS Code extension releases
- **`next`**: Pre-release versions for early access to new features

**Using stable releases (recommended):**

```bash
npx -y @nabsolutions/nab-al-tools-mcp
```

**Using pre-release versions:**

```bash
npx -y @nabsolutions/nab-al-tools-mcp@next
```

### Option 1: Use with npx (Recommended)

No installation required! MCP clients can run the server directly using npx:

```bash
# Stable release (default)
npx -y @nabsolutions/nab-al-tools-mcp

# Pre-release version
npx -y @nabsolutions/nab-al-tools-mcp@next
```

### Option 2: Global Installation

For faster startup times and offline usage:

```bash
# Stable release
npm install -g @nabsolutions/nab-al-tools-mcp

# Pre-release version
npm install -g @nabsolutions/nab-al-tools-mcp@next
```

### Option 3: Local Installation

For project-specific usage:

```bash
# Stable release
npm install @nabsolutions/nab-al-tools-mcp

# Pre-release version
npm install @nabsolutions/nab-al-tools-mcp@next
```

### Option 4: VS Code Extension Bundle

The server is also bundled with the NAB AL Tools VS Code extension and can be run as a standalone Node.js application from the extension directory.

## Available Tools

### 0. initialize

**Purpose**: Initialize the server with an AL app folder (and optional workspace file). Locates the generated `.g.xlf` file, loads the app manifest from `app.json`, and stores the result as a **fallback** used by `refreshXlf`, `saveTranslatedTexts` and `createLanguageXlf` whenever those tools' own `appFolderPath` parameter is omitted.

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `idempotentHint`: true (same result when run multiple times)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `appFolderPath` (required): The absolute path to the AL app folder that contains `app.json`
- `workspaceFilePath` (optional): Path to a `.code-workspace` file for additional settings

> **Parallel/multi-agent usage**: this server process may be shared by several agents or sessions (e.g. subagents), and each call to `initialize` overwrites the same global state for all of them. If more than one agent/process works on different app folders against this same MCP server (for example two git worktrees of the same app), do **not** rely on `initialize` alone — pass `appFolderPath` (and `workspaceFilePath` if applicable) explicitly to `refreshXlf`, `saveTranslatedTexts` and `createLanguageXlf` on every call instead, so each call resolves the correct app regardless of what any other agent last initialized.

**Example**:

```json
{
  "appFolderPath": "d:/project/app",
  "workspaceFilePath": "d:/project/app.code-workspace"
}
```

### 1. refreshXlf

**Purpose**: Refresh and synchronize a XLF language file using the app's generated XLF file

**Annotations**:

- `readOnlyHint`: false (modifies files)
- `destructiveHint`: false (preserves existing translations)
- `idempotentHint`: true (same result when run multiple times)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the target XLF file to be refreshed/synchronized
- `appFolderPath` (optional): Absolute path to the AL app folder. When provided, settings and the generated `.g.xlf` file are resolved fresh from this folder instead of the app from the last `initialize` call, and `initialize` does not need to have been called first. **Required** when multiple agents/processes share this MCP server and work on different app folders in parallel.
- `workspaceFilePath` (optional): Path to a `.code-workspace` file for additional settings, used together with `appFolderPath`. **Never inherited** from a prior `initialize` call, even for the same app folder - pass it explicitly here whenever workspace-file settings matter for this call.

**Returns**: JSON object summarizing the refresh:

- `fileName`: Name of the refreshed target XLF file
- `insertedTranslations`: Number of new translation units inserted from the generated XLF file
- `removedTranslations`: Number of translation units removed (no longer present in the generated XLF file)
- `updatedSources`: Number of source texts updated to match the generated XLF file
- `updatedNotes`: Number of notes updated (e.g. developer or Xliff Generator notes)
- `removedNotes`: Number of notes removed
- `updatedMaxWidths`: Number of `maxwidth` attributes updated
- `addedSuggestions`: Number of translation suggestions added from matching
- `untranslatedCount`: Number of texts still needing translation after the refresh
- `needsReviewCount`: Number of texts flagged for review after the refresh

**Example**:

```json
{
  "filePath": "d:/project/app/Translations/MyApp.da-DK.xlf",
  "appFolderPath": "d:/project/app",
  "workspaceFilePath": "d:/project/app.code-workspace"
}
```

### 2. getTextsToTranslate

**Purpose**: Retrieve untranslated texts from a specified XLF file

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the XLF file to retrieve untranslated texts from
- `offset` (required): Starting position for pagination (0-based index, min: 0)
- `limit` (required): Maximum number of texts to retrieve (min: 1)
- `sourceLanguageFilePath` (optional): Path to source language XLF file for reference

**Returns**: JSON object containing:

- `totalUntranslatedCount`: Total number of untranslated texts in the file
- `returnedCount`: Number of texts returned in this batch (useful for pagination)
- `texts`: Array of translation objects with:
  - `id`: Unique identifier
  - `source`: Source text to be translated
  - `sourceLanguage`: Source language code
  - `context`: Context description (e.g., "Table Customer - Field Name - Property Caption")
  - `maxLength`: Character limit (if applicable)
  - `comments`: Contextual comments explaining placeholders

### 3. getTranslatedTextsMap

**Purpose**: Get previously translated texts as a translation map grouped by source text

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the XLF file to retrieve translated texts map from
- `offset` (required): Starting position for pagination (0-based index, min: 0)
- `limit` (required): Maximum number of translation groups to retrieve (min: 1)
- `sourceLanguageFilePath` (optional): Path to source language XLF file for reference

**Returns**: JSON array of translation objects:

- `sourceText`: The original text
- `targetTexts`: Array of translated versions
- `sourceLanguage`: Source language code

### 4. getTranslatedTextsByState

**Purpose**: Get translated texts filtered by their translation state

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the XLF file to retrieve translated texts from
- `offset` (required): Starting position for pagination (0-based index, min: 0)
- `limit` (required): Maximum number of texts to retrieve (min: 1)
- `translationStateFilter` (optional): Filter by state ("needs-review", "translated", "final", "signed-off")
- `sourceText` (optional): Filter to find translations containing this source text
- `sourceLanguageFilePath` (optional): Path to source language XLF file for reference

**Returns**: JSON array of objects containing:

- `id`: Unique identifier
- `source`: Source text
- `target`: Translated text
- `state`: Translation state
- `reviewReason`: Review reason (if available)
- `context`: Context description
- `maxLength`: Character limit (if applicable)
- `comments`: Contextual comments

### 5. saveTranslatedTexts

**Purpose**: Save translated texts to a specified XLF file

**Annotations**:

- `readOnlyHint`: false (modifies files)
- `destructiveHint`: false (updates existing translations)
- `idempotentHint`: false (each call may have different effects)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the XLF file where translations will be saved
- `translations` (required): Array of translation objects (min: 1)
  - `id`: Unique identifier of the translation unit to update
  - `targetText`: The translated text to save
  - `targetState` (optional): State to set ("needs-review-translation", "translated", "final", "signed-off")
- `appFolderPath` (optional): Absolute path to the AL app folder. When provided, settings are resolved fresh from this folder instead of the app from the last `initialize` call, and `initialize` does not need to have been called first. **Required** when multiple agents/processes share this MCP server and work on different app folders in parallel.
- `workspaceFilePath` (optional): Path to a `.code-workspace` file for additional settings, used together with `appFolderPath`. **Never inherited** from a prior `initialize` call, even for the same app folder - pass it explicitly here whenever workspace-file settings matter for this call.

**Returns**: JSON object summarizing the save:

- `fileName`: Name of the XLF file translations were saved to
- `savedCount`: Number of translation units explicitly saved from the `translations` input
- `propagatedCount`: Number of additional units automatically updated because they shared the same source text
- `targetLanguage`: Target language of the XLF file

### 6. createLanguageXlf

**Purpose**: Create a new XLF file for a specified target language based on a generated XLF file

**Annotations**:

- `readOnlyHint`: false (creates new files)
- `destructiveHint`: true (may update existing XLF files during base app matching)
- `idempotentHint`: false (each call creates a new file)
- `openWorldHint`: true (downloads base app translations from internet if matching is enabled)

**Parameters**:

- `targetLanguageCode` (required): Language code for the new XLF file (e.g., 'sv-SE', 'da-DK', 'de-DE')
- `matchBaseAppTranslation` (optional): Whether to match translations from the base app (default: false). When enabled, requires an internet connection to fetch translations from Microsoft's servers. (Add "https://nabaltools.file.core.windows.net/shared/base_app_lang_files" to your custom allowlist if you need this feature for the GitHub Copilot Coding Agent)
- `appFolderPath` (optional): Absolute path to the AL app folder. When provided, settings and the generated `.g.xlf` file are resolved fresh from this folder instead of the app from the last `initialize` call, and `initialize` does not need to have been called first. **Required** when multiple agents/processes share this MCP server and work on different app folders in parallel.
- `workspaceFilePath` (optional): Path to a `.code-workspace` file for additional settings, used together with `appFolderPath`. **Never inherited** from a prior `initialize` call, even for the same app folder - pass it explicitly here whenever workspace-file settings matter for this call.

**Returns**: JSON object containing:

- `numberOfMatches`: Number of translations matched from base app (if enabled)
- `targetXlfFilepath`: Path to the newly created XLF file

**Example**:

```json
{
  "targetLanguageCode": "sv-SE",
  "matchBaseAppTranslation": false,
  "appFolderPath": "d:/project/app"
}
```

### 7. getTextsByKeyword

**Purpose**: Search source or target texts in an XLF file for a given keyword or regular expression and return matching translation units. By default, this tool searches the `<source>` element and includes untranslated units. When `searchInTarget` is true, it searches only the `<target>` element and excludes untranslated units. This tool can be used to discover how a specific word or phrase is used across the application and to inspect how that word or phrase has been translated in different contexts, which helps when reviewing terminology, ensuring consistency, or preparing glossary entries.

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `openWorldHint`: false (works with local files only)

**Parameters**:

- `filePath` (required): Path to the XLF file to search in
- `offset` (required): Starting position for pagination (0-based index, min: 0)
- `limit` (required): Maximum number of texts to retrieve (min: 0). Use `0` to return all matches.
- `keyword` (required): The keyword or phrase to search for. When `isRegex` is true this is treated as a regular expression.
- `caseSensitive` (optional): Enable case-sensitive matching (default: false)
- `isRegex` (optional): Treat `keyword` as a regular expression (default: false)
- `searchInTarget` (optional): Search in target text instead of source text (default: false). When true, only translated units with matching target text are returned.

**Returns**: JSON array of objects containing:

- `id`: Unique identifier
- `sourceText`: Source text
- `sourceLanguage`: Source language code
- `targetText`: Translated text (may be empty for untranslated units)
- `translationState`: Translation state (if available)
- `reviewReason`: Review reason (if available)
- `context`: Context description
- `maxLength`: Character limit (if applicable)
- `comment`: Contextual comments

**Example**:

```json
{
  "filePath": "d:/project/app/Translations/MyApp.sv-SE.xlf",
  "offset": 0,
  "limit": 0,
  "keyword": "This is a test",
  "caseSensitive": false,
  "isRegex": false
}
```

### 8. getGlossaryTerms

**Purpose**: Return glossary terminology pairs for a target language (and optional source language, default en-US) from the built-in Business Central glossary. Optionally merge with a local project-specific glossary where local terms take precedence. Useful to enforce consistent terminology during translation, suggestion generation, and review.

**Annotations**:

- `readOnlyHint`: true (read-only operation)
- `openWorldHint`: false (works with built-in glossary and optional local glossary; no external access)

**Parameters**:

- `targetLanguageCode` (required): Target language code to return terms for (BC language codes, e.g., `en-US`, `en-GB`, `da-DK`, `de-DE`, `es-ES_tradnl`, `es-MX`, `fi-FI`, `fr-FR`, `it-IT`, `nb-NO`, `nl-NL`, `sv-SE`).
- `sourceLanguageCode` (optional): Source language code to use as the source column (default `en-US`).
- `localGlossaryPath` (optional): Absolute path to a local glossary TSV file. When provided, local glossary terms will be merged with the built-in glossary, with local terms taking precedence for duplicate entries (matching source text). The local glossary file must be in TSV format with:
  - First column: en-US (source language, typically)
  - Last column: Description (optional, can be omitted)
  - Columns in between: language codes (e.g., da-DK, sv-SE, etc.)
  - First line: ISO language codes as headers
- `ignoreMissingLanguage` (optional): When set to `true`, if the target or source language column is missing from a glossary file, the tool returns an empty result instead of throwing an error. Default is `false`.

**Returns**: JSON array of glossary entries:

- `source`: Source term
- `target`: Target term
- `description`: Short description or note about the term (when available, empty string if not)

**Example**:

```json
{
  "targetLanguageCode": "sv-SE",
  "sourceLanguageCode": "en-US",
  "localGlossaryPath": "/path/to/project/local-glossary.tsv",
  "ignoreMissingLanguage": false
}
```

**Local Glossary Format Example**:

```tsv
en-US	da-DK	sv-SE	Description
Item	Artikel	Artikel	Our preferred translation
Custom Term	Brugerdefineret	Anpassad term	Project-specific term
```

## Usage

### Command Line

```bash
# Using npx (recommended)
npx -y @nabsolutions/nab-al-tools-mcp

# Using globally installed package
nab-al-tools-mcp

# Using locally installed package
npx @nabsolutions/nab-al-tools-mcp

# From VS Code extension bundle (development)
node dist/mcp/server.js
```

### MCP Client Integration

The server implements the standard MCP protocol and can be integrated with any MCP-compatible client. Configure your MCP client to connect to this server using stdio transport.

#### Claude Desktop Configuration

**Using npx with stable release (recommended):**

```json
{
  "mcpServers": {
    "nab-al-tools": {
      "command": "npx",
      "args": ["-y", "@nabsolutions/nab-al-tools-mcp"]
    }
  }
}
```

**Using npx with pre-release:**

```json
{
  "mcpServers": {
    "nab-al-tools": {
      "command": "npx",
      "args": ["-y", "@nabsolutions/nab-al-tools-mcp@next"]
    }
  }
}
```

**Using globally installed package:**

```json
{
  "mcpServers": {
    "nab-al-tools": {
      "command": "nab-al-tools-mcp"
    }
  }
}
```

#### GitHub Copilot Coding Agent Configuration

**Using npx with stable release (recommended):**

```json
{
  "mcpServers": {
    "nab-al-tools": {
      "type": "local",
      "command": "npx",
      "args": ["-y", "@nabsolutions/nab-al-tools-mcp"]
    }
  }
}
```

**Using npx with pre-release:**

```json
{
  "mcpServers": {
    "nab-al-tools": {
      "type": "local",
      "command": "npx",
      "args": ["-y", "@nabsolutions/nab-al-tools-mcp@next"]
    }
  }
}
```

#### Legacy Configuration (VS Code Extension Bundle)

```json
{
  "mcpServers": {
    "nab-al-tools-mcp-server": {
      "type": "stdio",
      "command": "node",
      "args": ["c:/path/to/nab-al-tools/extension/dist/mcp/server.js"]
    }
  }
}
```

### VS Code Integration

The server is not enabled automatically in VS Code, since the same set of tools are already available. But the MCP Server _can_ be configured manually if needed.

## Error Handling

The server implements comprehensive error handling following MCP best practices:

### Input Validation Errors

- **Zod Schema Validation**: Parameter type and constraint validation
- **File Path Validation**: Ensures XLF files exist and are accessible
- **Parameter Range Validation**: Enforces min/max limits for pagination parameters

### Operational Errors

- **File System Errors**: Handles missing files, permission issues
- **XML Parsing Errors**: Graceful handling of malformed XLIFF files
- **Translation Unit Errors**: Clear error messages for invalid translation IDs

### Error Response Format

All errors are returned with:

- `isError: true`
- Detailed error messages in the `content` array
- Error type classification (validation vs operational)

## Performance Considerations

- **Pagination**: All list operations support offset/limit for large datasets
- **Batch Operations**: saveTranslatedTexts supports up to 100 translations per call
- **File Caching**: Efficient XLIFF file parsing and caching
- **Memory Management**: Proper cleanup of large XML documents

## Security

- **Input Sanitization**: All file paths and parameters are validated
- **File System Access**: Limited to specified project directories
- **No External Access**: Server operates only on local files (openWorldHint: false)

## Troubleshooting

### Common Issues

1. **File Not Found Errors**

   - Ensure XLF file paths are absolute and accessible
   - Verify the Translations folder structure is correct

2. **Invalid Translation Unit ID**

   - Check that the ID exists in the target XLF file
   - Ensure the XLF file is not corrupted

3. **Permission Errors**
   - Verify write permissions for target XLF files
   - Ensure no other processes are locking the files

### Logs

The server logs to stderr for debugging while keeping stdout clean for MCP communication.

## Dependencies

### Runtime Requirements

- Node.js >= 20.0.0
- npm (for package installation)

### Package Dependencies

- @modelcontextprotocol/sdk
- zod (for input validation)
- Standard NAB AL Tools dependencies (for XLIFF processing)

### Installation Methods

- **npx**: No dependencies needed, downloads automatically
- **Global/Local**: Requires npm install
- **VS Code Extension**: Bundled with extension dependencies

## Version Compatibility

This MCP server is compatible with:

- MCP Specification v1.0+
- AL Language Extensions
- Business Central development environments

---

For more information about the NAB AL Tools extension, visit the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=nabsolutions.nab-al-tools).
