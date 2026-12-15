#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import * as path from "path";
import {
  refreshXlfFromGXlfCore,
  getTextsToTranslateCore,
  getTranslatedTextsMapCore,
  getTranslatedTextsByStateCore,
  getTextsByKeywordCore,
  saveTranslatedTextsCore,
  createTargetXlfFileCore,
  ITranslationToSave,
} from "../ChatTools/shared/XliffToolsCore";
import { getGlossaryTermsCore } from "../ChatTools/shared/GlossaryCore";
import { resolveAppContextFromFolder } from "../ChatTools/shared/ToolHelpers";
import { Settings, AppManifest } from "../Settings/Settings";
import { allowedLanguageCodes } from "../shared/languages";

// Global state variables for initialization
let isInitialized = false;
let globalSettings: Settings;
let globalAppManifest: AppManifest;
let globalGXlfFilePath: string;

/**
 * Check if the MCP server has been initialized.
 * Throws an error if not initialized.
 */
function ensureInitialized(): void {
  if (!isInitialized) {
    throw new Error(
      "MCP server not initialized. Either call the 'initialize' tool first with appFolderPath (and optionally workspaceFilePath), or pass 'appFolderPath' directly to this tool call."
    );
  }
}

/**
 * Standardized error handling for MCP tools.
 */
function handleMcpToolError(
  error: unknown,
  operation: string
): {
  content: { type: "text"; text: string }[];
  isError: boolean;
} {
  if (error instanceof z.ZodError) {
    return {
      content: [
        {
          type: "text",
          text: `Input validation error: ${error.issues
            .map((e) => `${e.path.join(".")}: ${e.message}`)
            .join(", ")}`,
        },
      ],
      isError: true,
    };
  }

  const errorMessage = error instanceof Error ? error.message : String(error);

  return {
    content: [
      {
        type: "text",
        text: `Error ${operation}: ${errorMessage}`,
      },
    ],
    isError: true,
  };
}

export const mcpServerId = "nab-al-tools-mcp-server";
export const mcpServerVersion = "1.51.612151538";
export const mcpServerTitle = "NAB AL Tools MCP Server";

/**
 * NAB AL Tools MCP Server
 *
 * Provides translation management tools for AL language and Microsoft Dynamics 365 Business Central extensions.
 * This server implements the same tools as specified in the NAB AL Tools VS Code extension languageModelTools.
 */

// Create the MCP server
export const server = new McpServer(
  {
    name: mcpServerId,
    version: mcpServerVersion,
    title: mcpServerTitle,
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define Zod schemas for input validation with proper descriptions

// Shared optional override parameters used by 'refreshXlf', 'saveTranslatedTexts' and
// 'createLanguageXlf' to resolve the app independently of any previous 'initialize' call.
const appFolderPathOverrideSchema = z
  .string()
  .optional()
  .describe(
    "Optional. The absolute path to the AL app folder that contains app.json. When provided, settings and the generated XLF file are resolved fresh from this folder instead of relying on the app from the last 'initialize' call, and 'initialize' does not need to have been called at all for this call to succeed. REQUIRED when multiple agents/processes share this MCP server and work on different app folders in parallel (e.g. two git worktrees of the same app) - otherwise this call may silently act on whichever app another agent last passed to 'initialize'."
  );
const workspaceFilePathOverrideSchema = z
  .string()
  .optional()
  .describe(
    "Optional. Path to the workspace (.code-workspace) file for additional settings, used only together with 'appFolderPath'. See the 'initialize' tool's 'workspaceFilePath' parameter for guidance on locating the correct workspace file. IMPORTANT: this is never inherited from a prior 'initialize' call, even if 'appFolderPath' is the same app that was initialized with a workspaceFilePath - if this call needs workspace-file settings (e.g. custom translation rules, target language configuration), you must pass 'workspaceFilePath' explicitly every time 'appFolderPath' is used. Omitting it means only '.vscode/settings.json' and defaults apply."
  );

const initializeSchema = z.object({
  appFolderPath: z
    .string()
    .describe(
      "The absolute path to the AL app folder that contains the app.json file (app manifest). This folder should contain the AL application source code and the Translations subfolder."
    ),
  workspaceFilePath: z
    .string()
    .optional()
    .describe(
      "Path to the workspace (.code-workspace) file for additional settings. This parameter is MANDATORY when the app is part of a VS Code workspace, as critical translation settings (like target language configuration, custom translation rules, and formatting options) are often defined in the workspace file. Omitting this parameter when a workspace file exists may result in incorrect translation behavior or missing essential configuration. To locate the correct workspace file: 1) Look for .code-workspace files in the app folder and its parent directories, 2) Check the Git repository root (identified by the .git folder) as workspace files are commonly placed there, 3) Search up the directory tree from the app folder until you find a .code-workspace file or reach the file system root. IMPORTANT: When a workspace file is found, verify that the app folder is actually included in that workspace by checking the workspace's folder configuration - if the app folder is not within the workspace scope, continue searching for other workspace files."
    ),
});

const refreshXlfSchema = z.object({
  filePath: z.string().describe("The absolute path to the XLF file to refresh"),
  appFolderPath: appFolderPathOverrideSchema,
  workspaceFilePath: workspaceFilePathOverrideSchema,
});

const getTextsToTranslateSchema = z.object({
  filePath: z
    .string()
    .describe(
      "The absolute path to the XLF file from which untranslated texts will be extracted."
    ),
  offset: z
    .number()
    .min(0)
    .describe(
      "The starting position (zero-based index) for retrieving results. Used for pagination to skip a specific number of translation units before returning results. IMPORTANT: After calling saveTranslatedTexts, always restart pagination with offset 0, as saving translations changes which texts are considered 'untranslated' and affects the list order."
    ),
  limit: z
    .number()
    .min(0)
    .describe(
      "The maximum number of untranslated texts to return. Set to 0 to retrieve all available texts."
    ),
  sourceLanguageFilePath: z
    .string()
    .optional()
    .describe(
      "Optional. The absolute path to an alternative source language file. When specified, target texts from this file will be used as 'source' in the response. Useful for translating between similar languages (e.g., Swedish, Danish, Norwegian) instead of always using en-US as the source."
    ),
});

const getTranslatedTextsMapSchema = z.object({
  filePath: z
    .string()
    .describe(
      "The absolute path to the XLF file from which to retrieve translated texts. This file should contain translation units with completed target elements."
    ),
  offset: z
    .number()
    .min(0)
    .describe(
      "The starting position (zero-based index) for retrieving results. Used for pagination to skip a specific number of translation units before returning results. IMPORTANT: After calling saveTranslatedTexts, always restart pagination with offset 0, as saving translations can change the order and composition of translated texts."
    ),
  limit: z
    .number()
    .min(0)
    .describe(
      "The maximum number of translated texts to return in a single request. Controls result set size for pagination. Set to 0 to retrieve all available translations."
    ),
  sourceLanguageFilePath: z
    .string()
    .optional()
    .describe(
      "Optional. The absolute path to an alternative source language file. When specified, target texts from this file will be used as 'source' in the response. Particularly useful when translating between similar languages (e.g., Swedish, Danish, Norwegian) instead of always using en-US as the source."
    ),
});

const getTranslatedTextsByStateSchema = z.object({
  filePath: z
    .string()
    .describe(
      "The absolute path to the XLF file from which to retrieve translated texts. This file should contain translation units with translated target elements."
    ),
  offset: z
    .number()
    .min(0)
    .describe(
      "The starting position (zero-based index) for retrieving results. Used for pagination to skip a specific number of translation units before returning results. IMPORTANT: After calling saveTranslatedTexts, always restart pagination with offset 0, as saving translations can change the order and composition of texts by state."
    ),
  limit: z
    .number()
    .min(0)
    .describe(
      "The maximum number of translated texts to return in a single request. Controls result set size for pagination. Set to 0 to retrieve all available translations."
    ),
  translationStateFilter: z
    .enum(["needs-review", "translated", "final", "signed-off"])
    .optional()
    .describe(
      "The translation state to filter the results by. This can be one of the following: 'needs-review' (returns all translations that need review), 'translated' (completed translations), 'final' (finalized translations), or 'signed-off' (approved translations). If not specified, translations in all states will be returned."
    ),
  sourceText: z
    .string()
    .optional()
    .describe(
      "Optional. Filter results to only include translations that match this exact source text. This is particularly useful for: 1) Finding all translations of a specific phrase or term across different contexts, 2) Reviewing translation consistency for repeated text, 3) Updating all occurrences of a specific source text during translation review. For example, use 'Customer' to find all translations where the source text is exactly 'Customer', or 'Enter a value' to find translations of that specific instruction text."
    ),
  sourceLanguageFilePath: z
    .string()
    .optional()
    .describe(
      "Optional. The absolute path to an alternative source language file. When specified, target texts from this file will be used as 'source' in the response. Particularly useful when translating between similar languages (e.g., Swedish, Danish, Norwegian) instead of always using en-US as the source."
    ),
});

const getTextsByKeywordSchema = z.object({
  filePath: z.string().describe("The absolute path to the XLF file to search."),
  offset: z
    .number()
    .min(0)
    .describe(
      "The starting position (zero-based index) for retrieving results. Used for pagination to skip a specific number of translation units before returning results. IMPORTANT: After calling saveTranslatedTexts, always restart pagination with offset 0, as saving translations can change which texts match keyword searches."
    ),
  limit: z
    .number()
    .min(0)
    .describe(
      "The maximum number of texts to return in a single request. Set to 0 to retrieve all available translations."
    ),
  keyword: z
    .string()
    .min(1)
    .describe(
      "The keyword or regex pattern to search for in the source or target text."
    ),
  caseSensitive: z
    .boolean()
    .optional()
    .describe("Enable case-sensitive matching (default false)."),
  isRegex: z
    .boolean()
    .optional()
    .describe(
      "Treat the 'keyword' parameter as a regular expression (default false)."
    ),
  searchInTarget: z
    .boolean()
    .optional()
    .describe(
      "Search in target text instead of source text (default false). When true, only translated units with matching target text are returned."
    ),
});

const saveTranslatedTextsSchema = z.object({
  filePath: z
    .string()
    .describe(
      "The absolute path to the existing XLF file where translations should be saved. The file must already contain the translation units with source texts that correspond to the translations being provided."
    ),
  translations: z
    .array(
      z.object({
        id: z
          .string()
          .describe(
            "The unique identifier of the translation unit in the XLF file. This ID must match an existing translation unit in the file."
          ),
        targetText: z
          .string()
          .describe(
            "The translated text to be saved as the target content for the specified translation unit. This will replace any existing target text for the given unit. IMPORTANT: Because this is a JSON parameter, backslashes must be escaped by doubling them. For example, if the XLF source contains 'Line1\\\\Line2' (two backslashes), this parameter must contain 'Line1\\\\\\\\Line2' (four backslashes) so that after JSON parsing, the result will be two backslashes matching the source."
          ),
        targetState: z
          .enum([
            "needs-review-translation",
            "translated",
            "final",
            "signed-off",
          ])
          .optional()
          .describe(
            "The target state of the translation unit. This can be one of the following: 'needs-review-translation', 'translated', 'final', 'signed-off'. If not specified, the target state will be 'translated' (or nothing, if not working with target states)."
          ),
      })
    )
    .min(0)
    .optional()
    .describe(
      "An array of translation objects to be saved to the XLF file. Each object must contain both the unique identifier of the translation unit and the translated text to be inserted."
    ),
  appFolderPath: appFolderPathOverrideSchema,
  workspaceFilePath: workspaceFilePathOverrideSchema,
});

const getGlossaryTermsSchema = z.object({
  targetLanguageCode: z
    .enum(allowedLanguageCodes)
    .describe(
      "Target language code for which glossary entries should be returned."
    ),
  sourceLanguageCode: z
    .enum(allowedLanguageCodes)
    .optional()
    .describe(
      "Optional source language code (default en-US) used as the source terminology column."
    ),
  localGlossaryPath: z
    .string()
    .optional()
    .describe(
      "Optional absolute path to a local glossary file. If provided, the local glossary will be merged with the built-in glossary, with local terms taking precedence for duplicate entries. The file must be in TSV format with the first column as en-US (source language), the last column as Description (optional), and all columns in between as language codes. The first line must contain ISO language codes as headers."
    ),
  ignoreMissingLanguage: z
    .boolean()
    .optional()
    .describe(
      "Optional. When true, if the target or source language column is missing from a glossary file, return an empty result instead of throwing an error. Default is false."
    ),
});

const createLanguageXlfSchema = z.object({
  targetLanguageCode: z
    .string()
    .describe(
      "Language code for the new XLF file (e.g., 'sv-SE', 'da-DK', 'de-DE')."
    ),
  matchBaseAppTranslation: z
    .boolean()
    .optional()
    .default(false)
    .describe(
      "Whether to match translations from the base app (default: false). When enabled, the tool will pre-populate the new XLF file with matching translations from Microsoft's base application. Requires an internet connection to fetch translations from Microsoft's servers."
    ),
  appFolderPath: appFolderPathOverrideSchema,
  workspaceFilePath: workspaceFilePathOverrideSchema,
});

// Tool 0: Initialize
// Initialize the MCP server with app folder and workspace settings
server.registerTool(
  "initialize",
  {
    description:
      "This tool initializes the MCP server with the AL app folder path and optional workspace file path. It locates the generated XLF file (.g.xlf) in the Translations folder, loads the app manifest from app.json, and configures global settings that are used as a fallback by 'refreshXlf', 'saveTranslatedTexts' and 'createLanguageXlf' whenever THEIR OWN 'appFolderPath' parameter is omitted. IMPORTANT for parallel/multi-agent usage: this server process may be shared by several agents (e.g. subagents, or multiple sessions), and each call to 'initialize' overwrites the same global state for all of them. If more than one agent/process works on different app folders (for example two git worktrees of the same app) against this same MCP server, do NOT rely on 'initialize' alone - always pass 'appFolderPath' (and 'workspaceFilePath' if applicable) explicitly to 'refreshXlf', 'saveTranslatedTexts' and 'createLanguageXlf' on every call, so each call is resolved against the correct app regardless of what any other agent last initialized.",
    inputSchema: initializeSchema.shape,
    annotations: {
      title: "Initialize MCP Server",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = initializeSchema.parse(args);
      const { appFolderPath, workspaceFilePath } = parsed;

      const context = resolveAppContextFromFolder(
        appFolderPath,
        workspaceFilePath
      );

      // Validate that the app has the TranslationFile feature
      if (!context.appManifest.features.includes("TranslationFile")) {
        throw new Error(
          `The app "${context.appManifest.name}" does not have the "TranslationFile" feature enabled. Please add "TranslationFile" to the features array in app.json to use translation tools.`
        );
      }

      // Store global state (used as a fallback when a tool call omits 'appFolderPath')
      globalAppManifest = context.appManifest;
      globalSettings = context.settings;
      globalGXlfFilePath = context.gXlfFilePath;
      isInitialized = true;

      return {
        content: [
          {
            type: "text",
            text: `Successfully initialized MCP server for app "${globalAppManifest.name}" (${globalAppManifest.version}). Generated XLF file: ${globalGXlfFilePath}`,
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "initializing MCP server");
    }
  }
);

// Tool 1: refreshXlf
// Refresh and synchronize a XLF language file using the generated XLF file
server.registerTool(
  "refreshXlf",
  {
    description:
      "This tool refreshes and synchronizes a XLF language file using the generated XLF file for the app. It should be called before starting the translation process to ensure the XLF file is up-to-date with the latest AL code changes, and again after all translations have been completed to ensure everything is handled and finalized. The tool synchronizes the target XLF file with the latest changes from the generated file by preserving existing translations while adding new translation units from the generated file. It maintains the state of translated units and sorts the file according to the g.xlf structure. This synchronization process ensures that the translation file stays up-to-date with the latest AL code changes without losing existing translation work. By default, the app is the one from the last 'initialize' call; pass 'appFolderPath' to target a specific app instead (REQUIRED when multiple agents/processes share this MCP server and work on different app folders in parallel, to avoid refreshing against another app's generated XLF file). Returns a JSON object summarizing the refresh: fileName, insertedTranslations, removedTranslations, updatedSources, updatedNotes, removedNotes, updatedMaxWidths, addedSuggestions, untranslatedCount (number of texts still needing translation after the refresh), and needsReviewCount (number of texts flagged for review).",
    inputSchema: refreshXlfSchema.shape,
    annotations: {
      title: "Refresh XLF Translation File",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = refreshXlfSchema.parse(args);
      const { filePath, appFolderPath, workspaceFilePath } = parsed;

      let gXlfFilePath: string;
      let settings: Settings;
      if (appFolderPath) {
        const context = resolveAppContextFromFolder(
          appFolderPath,
          workspaceFilePath
        );
        gXlfFilePath = context.gXlfFilePath;
        settings = context.settings;
      } else {
        ensureInitialized();
        gXlfFilePath = globalGXlfFilePath;
        settings = globalSettings;
      }

      const result = await refreshXlfFromGXlfCore(
        gXlfFilePath,
        filePath,
        settings
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "refreshing XLF file");
    }
  }
);

// Tool 2: getTextsToTranslate
// Retrieve untranslated texts from a specified XLF file
server.registerTool(
  "getTextsToTranslate",
  {
    description:
      "This tool retrieves untranslated texts from a specified XLF file. It returns a JSON object containing: texts (array of translation objects with id, source text, source language, context, maxLength, and comments), totalUntranslatedCount (the total number of untranslated texts in the file), and returnedCount (the number of texts returned in this batch). Each text object includes: id (unique identifier), source text (to be translated), source language, context (describes the context of what is being translated, such as 'Table Customer - Field Name - Property Caption' or 'Page Sales Order - Action Post - Property Caption'), maxLength (character limit if applicable), and contextual comments (explains placeholders like %1, %2, %3 etc.). The context field provides crucial context by identifying the specific AL object (table, page, codeunit, etc.), element (field, action, control), and property (caption, tooltip, etc.) being translated, enabling more accurate and contextually appropriate translations. The totalUntranslatedCount and returnedCount fields help track overall translation progress and pagination. This tool streamlines the translation workflow by identifying which texts need translation and providing comprehensive context for accurate localization.",
    inputSchema: getTextsToTranslateSchema.shape,
    annotations: {
      title: "Get Texts to Translate",
      readOnlyHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = getTextsToTranslateSchema.parse(args);
      const { filePath, offset, limit, sourceLanguageFilePath } = parsed;

      // Execute core function (no settings needed for read-only operation)
      const result = getTextsToTranslateCore(
        filePath,
        offset,
        limit,
        sourceLanguageFilePath
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "retrieving texts to translate");
    }
  }
);

// Tool 3: getTranslatedTextsMap
// Get previously translated texts from a specified XLF file as a translation map
server.registerTool(
  "getTranslatedTextsMap",
  {
    description:
      "This tool retrieves previously translated texts from a specified XLF file as a translation map. It returns a JSON array of translation objects, each containing: sourceText (the original text), targetTexts (an array of one or more translated versions), and sourceLanguage. This unique format groups all translations by their source text, which is particularly useful when the same source text has been translated differently in various contexts or has multiple acceptable translations. For example: {'sourceText': 'Total', 'targetTexts': ['Total', 'Totalt'], 'sourceLanguage': 'en-US'}. This tool helps maintain translation consistency by providing access to existing translation patterns and terminology variations, allowing you to reference previously translated phrases and understand translation choices when working on new content.",
    inputSchema: getTranslatedTextsMapSchema.shape,
    annotations: {
      title: "Get Translated Texts Map",
      readOnlyHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = getTranslatedTextsMapSchema.parse(args);
      const { filePath, offset, limit, sourceLanguageFilePath } = parsed;

      // Execute core function (no settings needed for read-only operation)
      const result = getTranslatedTextsMapCore(
        filePath,
        offset,
        limit,
        sourceLanguageFilePath
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "retrieving translated texts map");
    }
  }
);

// Tool 4: getTranslatedTextsByState
// Get translated texts filtered by their translation state
server.registerTool(
  "getTranslatedTextsByState",
  {
    description:
      "This tool retrieves translated texts from a specified XLF file, filtered by their translation state. It returns a JSON array of objects containing: id (unique identifier), source text, source language, target text, alternativeTranslations (optional array of additional translation suggestions when multiple targets exist), context (describes the context of what is being translated, such as 'Table Customer - Field Name - Property Caption' or 'Page Sales Order - Action Post - Property Caption'), translation state, review reason (if available), maxLength (character limit if applicable), and contextual comments (explains placeholders like %1, %2, %3 etc.). The context field provides crucial context by identifying the specific AL object (table, page, codeunit, etc.), element (field, action, control), and property (caption, tooltip, etc.) being translated, enabling better understanding of existing translations and their business context. The alternativeTranslations property is particularly useful when reviewing translation suggestions marked with [NAB: SUGGESTION] tokens. This tool streamlines the translation workflow by allowing you to filter translations by their state (e.g., 'needs-review', 'translated', 'final', 'signed-off') and providing comprehensive context for accurate localization.",
    inputSchema: getTranslatedTextsByStateSchema.shape,
    annotations: {
      title: "Get Translated Texts by State",
      readOnlyHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = getTranslatedTextsByStateSchema.parse(args);
      const {
        filePath,
        offset,
        limit,
        translationStateFilter,
        sourceText,
        sourceLanguageFilePath,
      } = parsed;

      // Execute core function (no settings needed for read-only operation)
      const result = getTranslatedTextsByStateCore(
        filePath,
        offset,
        limit,
        translationStateFilter,
        sourceText,
        sourceLanguageFilePath
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "retrieving translated texts by state");
    }
  }
);

// Tool: getTextsByKeyword
server.registerTool(
  "getTextsByKeyword",
  {
    description:
      "This tool searches source or target texts in an XLF file for a given keyword or regex and returns matching translation units. By default, it searches in source texts (includes untranslated units). When searchInTarget is true, it searches only in target texts (excludes untranslated units). Returns objects containing: id, source text, source language, target text, alternativeTranslations (optional array of additional translation suggestions when multiple targets exist), context, translation state, review reason, maxLength, and comments. Use this to discover how a specific word or phrase is used across the application and to inspect how it has been translated in different contexts.",
    inputSchema: getTextsByKeywordSchema.shape,
    annotations: {
      title: "Get Texts by Keyword",
      readOnlyHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      const parsed = getTextsByKeywordSchema.parse(args);
      const {
        filePath: kwFilePath,
        offset: kwOffset,
        limit: kwLimit,
        keyword,
        caseSensitive,
        isRegex,
        searchInTarget,
      } = parsed;
      // Execute core function (no settings needed for read-only operation)
      const result = getTextsByKeywordCore(
        kwFilePath,
        kwOffset,
        kwLimit,
        keyword,
        caseSensitive || false,
        isRegex || false,
        searchInTarget || false
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "searching texts by keyword");
    }
  }
);

// Tool 5: saveTranslatedTexts
// Save translated texts to a specified XLF file
server.registerTool(
  "saveTranslatedTexts",
  {
    description:
      "This tool writes translated texts to a specified XLF file using settings for the app. It accepts an array of translation objects, each containing a unique identifier and the translated text to be saved. For optimal performance, submit multiple translations in a single batch rather than making individual calls. This tool enables efficient updating of XLF files with new or revised translations, maintaining the integrity of the XLIFF format while updating only the specified translation units. By default, settings are taken from the last 'initialize' call; pass 'appFolderPath' to target a specific app instead (REQUIRED when multiple agents/processes share this MCP server and work on different app folders in parallel, to avoid using another app's settings). Returns a JSON object summarizing the save: fileName, savedCount (number of translation units explicitly saved from the 'translations' input), propagatedCount (number of additional units automatically updated because they shared the same source text), and targetLanguage.",
    inputSchema: saveTranslatedTextsSchema.shape,
    annotations: {
      title: "Save Translated Texts",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      // Validate input parameters
      const parsed = saveTranslatedTextsSchema.parse(args);
      const {
        filePath,
        translations,
        appFolderPath,
        workspaceFilePath,
      } = parsed;

      // Handle case where translations is undefined or empty
      if (!translations || translations.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                fileName: path.basename(filePath),
                savedCount: 0,
                propagatedCount: 0,
                message:
                  "No translations provided. No translations have been saved.",
              }),
            },
          ],
        };
      }

      let settings: Settings;
      if (appFolderPath) {
        settings = resolveAppContextFromFolder(appFolderPath, workspaceFilePath)
          .settings;
      } else {
        ensureInitialized();
        settings = globalSettings;
      }

      const result = saveTranslatedTextsCore(
        filePath,
        translations as ITranslationToSave[],
        settings
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "saving translated texts");
    }
  }
);

// Tool: createLanguageXlf
server.registerTool(
  "createLanguageXlf",
  {
    description:
      "This tool creates a new XLF file for a specified target language based on the app's generated XLF file. The tool creates a new XLF file ready for translation, optionally pre-populated with matching translations from Microsoft's base application. This streamlines the localization workflow by providing a foundation for translating AL extensions to new languages. By default, the app is the one from the last 'initialize' call; pass 'appFolderPath' to target a specific app instead (REQUIRED when multiple agents/processes share this MCP server and work on different app folders in parallel, to avoid creating the file against another app's generated XLF file). Returns a JSON object containing numberOfMatches (number of translations matched from the base app, if enabled) and targetXlfFilepath (path to the newly created XLF file).",
    inputSchema: createLanguageXlfSchema.shape,
    annotations: {
      title: "Create Target Language XLF File",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (args) => {
    try {
      const parsed = createLanguageXlfSchema.parse(args);
      const {
        targetLanguageCode,
        matchBaseAppTranslation,
        appFolderPath,
        workspaceFilePath,
      } = parsed;

      let settings: Settings;
      let gXlfFilePath: string;
      let appManifest: AppManifest;
      if (appFolderPath) {
        const context = resolveAppContextFromFolder(
          appFolderPath,
          workspaceFilePath
        );
        settings = context.settings;
        gXlfFilePath = context.gXlfFilePath;
        appManifest = context.appManifest;
      } else {
        ensureInitialized();
        settings = globalSettings;
        gXlfFilePath = globalGXlfFilePath;
        appManifest = globalAppManifest;
      }

      const result = await createTargetXlfFileCore(
        settings,
        gXlfFilePath,
        targetLanguageCode,
        matchBaseAppTranslation,
        appManifest
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result.data, null, 2),
          },
        ],
      };
    } catch (error) {
      return handleMcpToolError(error, "creating XLF file");
    }
  }
);

// Tool: getGlossaryTerms
server.registerTool(
  "getGlossaryTerms",
  {
    description:
      "This tool returns glossary terminology pairs for a target language (and optional source language, default en-US) from a built-in glossary, based on Business Central terminology and translations. Optionally, you can provide a path to a local glossary file to merge with the built-in glossary, where local terms take precedence for duplicate entries. It outputs a JSON array of objects with 'source', 'target', and 'description'. Usage scenarios: (1) Before starting a translation session - fetch glossary and feed to the LLM/agent prompt to enforce consistent terminology. (2) During automated translation suggestion generation - validate candidate targets against approved glossary terms. (3) QA/Review phase - highlight deviations from glossary to prioritize corrections. (4) Bulk alignment - use glossary list to perform search/replace or to seed a terminology memory. (5) Cross-language comparison - specify a non-default sourceLanguageCode to compare two non-English columns while still using English as reference if needed. (6) Local glossary integration - provide a localGlossaryPath to merge project-specific terminology with built-in terms, ensuring your custom terms override standard ones.",
    inputSchema: getGlossaryTermsSchema.shape,
    annotations: {
      title: "Get Glossary Entries",
      readOnlyHint: true,
      openWorldHint: false,
    },
  },
  async (args) => {
    try {
      const parsed = getGlossaryTermsSchema.parse(args);
      const {
        targetLanguageCode,
        sourceLanguageCode,
        localGlossaryPath,
        ignoreMissingLanguage,
      } = parsed;
      const glossaryFilePath = path.join(__dirname, "glossary.tsv");
      const result = getGlossaryTermsCore(
        glossaryFilePath,
        targetLanguageCode,
        sourceLanguageCode || "en-US",
        localGlossaryPath,
        ignoreMissingLanguage || false
      );
      return {
        content: [{ type: "text", text: JSON.stringify(result.data, null, 2) }],
      };
    } catch (error) {
      return handleMcpToolError(error, "retrieving glossary");
    }
  }
);

/**
 * Start the MCP server
 */
async function main(): Promise<void> {
  // The server logs to stderr for debugging while keeping stdout clean for MCP communication.
  console.error("Starting NAB AL Tools MCP Server...");

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("NAB AL Tools MCP Server is running on stdio transport");
}

// Only run as a standalone process (not when imported, e.g. by tests).
if (require.main === module) {
  // Handle process termination gracefully
  process.on("SIGINT", async () => {
    console.error("Received SIGINT, shutting down gracefully...");
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    console.error("Received SIGTERM, shutting down gracefully...");
    process.exit(0);
  });

  // Start the server
  main().catch((error) => {
    console.error("Fatal error in NAB AL Tools MCP Server:", error);
    process.exit(1);
  });
}
