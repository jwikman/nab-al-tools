import * as fs from "graceful-fs";
import * as path from "path";
import {
  Xliff,
  TargetState,
  CustomNoteType,
  TranslationToken,
  TransUnit,
  StateQualifier,
} from "../../Xliff/XLIFFDocument";
import { LanguageFunctionsSettings } from "../../Settings/LanguageFunctionsSettings";
import { AppManifest, Settings } from "../../Settings/Settings";
import * as XliffFunctions from "../../XliffFunctions";
import { getAppManifestFromXlfPath } from "./ToolHelpers";

/**
 * Core XLIFF functionality that is independent of VS Code.
 * This module can be used by both ChatTools (with VS Code) and MCP tools (without VS Code).
 */

export interface ITelemetryData {
  [key: string]: string | number | boolean | undefined;
}

export interface ICoreResult<T> {
  data: T;
  telemetry: ITelemetryData;
}

export interface IUntranslatedText {
  id: string;
  sourceText: string;
  sourceLanguage: string;
  comment?: string;
  maxLength?: number;
  context: string;
}

export interface IUntranslatedTextsResult {
  totalUntranslatedCount: number;
  returnedCount: number;
  texts: IUntranslatedText[];
}

export interface ITranslatedText {
  sourceText: string;
  targetTexts: string[];
  sourceLanguage: string;
}

export interface ITranslatedTextWithState {
  id: string;
  sourceText: string;
  sourceLanguage: string;
  targetText: string;
  alternativeTranslations?: string[];
  comment?: string;
  translationState?: string;
  reviewReason?: string;
  maxLength?: number;
  context: string;
}

export interface ITranslationToSave {
  id: string;
  targetText: string;
  targetState?: string;
}

/**
 * Core logic for getting untranslated texts from XLF file
 */
export function getTextsToTranslateCore(
  filePath: string,
  offset = 0,
  limit: number,
  sourceLanguageFilePath?: string
): ICoreResult<IUntranslatedTextsResult> {
  // Validation
  if (!filePath) {
    throw new Error(
      "The File path parameter is required. Please provide an absolute path to an XLF file. The path must be absolute, not relative."
    );
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `The file at path ${filePath} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
    );
  }

  const useCustomSourceLanguage = sourceLanguageFilePath
    ? sourceLanguageFilePath !== ""
    : false;
  const defaultLanguage = "en-US";
  let sourceLanguage = defaultLanguage;

  let sourceXliffDoc: Xliff | undefined;
  if (useCustomSourceLanguage) {
    const sourceLanguageFilePathNonNull = sourceLanguageFilePath || "";
    if (!fs.existsSync(sourceLanguageFilePathNonNull)) {
      throw new Error(
        `The source language file at path ${sourceLanguageFilePathNonNull} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
      );
    }
    sourceXliffDoc = Xliff.fromFileSync(sourceLanguageFilePathNonNull);
    sourceLanguage = sourceXliffDoc.targetLanguage;
  }

  const xliffDoc = Xliff.fromFileSync(filePath);

  if (!xliffDoc) {
    throw new Error(
      `Failed to load XLIFF document from ${filePath}. Please ensure the file is a valid XLIFF file.`
    );
  }

  let counter = 0;
  const untranslatedTexts = xliffDoc.transunit.filter((tu) =>
    tu.needsTranslation()
  );
  const response: IUntranslatedText[] = [];

  untranslatedTexts.forEach((tu) => {
    counter++;
    if (counter - offset > limit && limit !== 0) {
      return;
    }
    if (counter > offset) {
      let sourceText = tu.source;
      let currentSourceLanguage = sourceLanguage;
      if (useCustomSourceLanguage) {
        const sourceTu = sourceXliffDoc?.getTransUnitById(tu.id);
        if (sourceTu) {
          sourceText = sourceTu.target.textContent;
        } else {
          currentSourceLanguage = defaultLanguage;
        }
      }
      let maxLength = undefined;
      if (tu.maxwidth) {
        maxLength = tu.maxwidth;
      }
      response.push({
        id: tu.id,
        sourceText: sourceText,
        sourceLanguage: currentSourceLanguage,
        maxLength: maxLength,
        comment: !tu.developerNote()
          ? undefined
          : tu.developerNoteContent() === ""
          ? undefined
          : tu.developerNoteContent(),
        context: tu.xliffGeneratorNoteContent(),
      });
    }
  });

  // Prepare telemetry data
  const telemetryData: ITelemetryData = {
    sourceLanguage: sourceLanguage,
    targetLanguage: xliffDoc.targetLanguage,
    offset: offset,
    limit: limit,
    returnedCount: response.length,
    totalUntranslatedCount: untranslatedTexts.length,
  };

  return {
    data: {
      texts: response,
      totalUntranslatedCount: untranslatedTexts.length,
      returnedCount: response.length,
    },
    telemetry: telemetryData,
  };
}

/**
 * Core logic for saving translated texts to XLF file
 */
export interface ISaveTranslatedTextsResult {
  fileName: string;
  savedCount: number;
  propagatedCount: number;
  targetLanguage: string;
}

export function saveTranslatedTextsCore(
  filePath: string,
  translations: ITranslationToSave[],
  settings: Settings,
  _languageFunctionsSettings?: LanguageFunctionsSettings
): ICoreResult<ISaveTranslatedTextsResult> {
  // Validation
  if (!filePath) {
    throw new Error(
      "The File path parameter is required. Please provide an absolute path to an XLF file. The path must be absolute, not relative."
    );
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `The file at path ${filePath} does not exist. Please provide a valid file path.`
    );
  }

  const xliffDoc = Xliff.fromFileSync(filePath);

  if (!xliffDoc) {
    throw new Error(
      `Failed to load XLIFF document from ${filePath}. Please ensure the file is a valid XLIFF file.`
    );
  }
  const languageFunctionsSettings =
    _languageFunctionsSettings ?? new LanguageFunctionsSettings(settings);

  // Translation units explicitly submitted in this batch are saved via their own
  // iteration below, not via propagation - exclude them so propagatedCount isn't
  // double-counted when two submitted units share the same source text.
  const explicitlySubmittedIds = new Set(translations.map((t) => t.id));

  // Track distinct propagated unit IDs (not a running counter): when
  // NAB.SetExactMatchToState loops a propagated unit's state back to
  // "needs-translation"/"new", that same unit can become an eligible
  // propagation match again for a later translation in this batch. A Set
  // ensures each physical unit is only ever counted once.
  const propagatedIds = new Set<string>();

  let savedCount = 0;
  for (const translation of translations) {
    const tu = xliffDoc.transunit.find((tu) => tu.id === translation.id);
    if (tu) {
      const sourceText = tu.source;

      // Ensure only one target element exists - remove any extra targets
      if (tu.targets.length > 1) {
        tu.targets = [tu.targets[0]];
      }
      tu.target.textContent = translation.targetText;

      savedCount++;

      // Determine if this translation should be propagated to other units with the same source
      // Propagate for: undefined, translated, final, signed-off (but not needs-review-translation)
      const shouldPropagate =
        translation.targetState === undefined ||
        translation.targetState === "translated" ||
        translation.targetState === "final" ||
        translation.targetState === "signed-off";

      if (languageFunctionsSettings.useTargetStates) {
        switch (translation.targetState) {
          case undefined:
            tu.target.state = TargetState.translated;
            break;
          case "needs-review-translation":
            tu.target.state = TargetState.needsReviewTranslation;
            break;
          case "translated":
            tu.target.state = TargetState.translated;
            break;
          case "final":
            tu.target.state = TargetState.final;
            break;
          case "signed-off":
            tu.target.state = TargetState.signedOff;
            break;
          default:
            throw new Error(
              `Invalid target state: ${translation.targetState}. Valid states are: needs-review-translation, translated, final, signed-off.`
            );
        }
      } else {
        tu.target.translationToken = undefined; // Clear the translation token
      }

      tu.removeCustomNote(CustomNoteType.refreshXlfHint);

      // If targetState is "translated", "final", "signed-off" or undefined, update all other transUnits with the same source
      if (shouldPropagate) {
        const matchingUnits = xliffDoc.transunit.filter((otherTu) => {
          if (
            otherTu.id === tu.id ||
            otherTu.source !== sourceText ||
            explicitlySubmittedIds.has(otherTu.id)
          ) {
            return false;
          }

          // Only propagate to units that need translation (not review states)
          if (languageFunctionsSettings.useTargetStates) {
            // For External mode: only propagate to units that need translation
            return (
              otherTu.target.state === TargetState.needsTranslation ||
              otherTu.target.state === TargetState.new ||
              (!otherTu.target.state && !otherTu.target.textContent)
            );
          } else {
            // For NAB Tags mode: only propagate to units with notTranslated token or empty
            return (
              otherTu.target.translationToken ===
                TranslationToken.notTranslated ||
              (!otherTu.target.translationToken && !otherTu.target.textContent)
            );
          }
        });

        for (const matchingTu of matchingUnits) {
          matchingTu.target.textContent = translation.targetText;

          // Ensure only one target element exists - remove any extra targets
          if (matchingTu.targets.length > 1) {
            matchingTu.targets = [matchingTu.targets[0]];
          }

          matchingTu.removeCustomNote(CustomNoteType.refreshXlfHint);

          // Apply the same logic as in matchTranslationsFromTranslationMap
          if (languageFunctionsSettings.useTargetStates) {
            // For External modes, use exactMatch logic
            const newTargetState = languageFunctionsSettings.setExactMatchToState
              ? languageFunctionsSettings.setExactMatchToState
              : TargetState.translated;
            matchingTu.target.state = newTargetState;
            matchingTu.target.stateQualifier = StateQualifier.exactMatch;

            // Apply exactMatchState if configured
            if (
              languageFunctionsSettings.setExactMatchToState &&
              matchingTu.target.stateQualifier === StateQualifier.exactMatch
            ) {
              matchingTu.target.state =
                languageFunctionsSettings.setExactMatchToState;
              matchingTu.target.stateQualifier = undefined;
            }
          } else {
            // For NAB Tags mode, respect autoAcceptSuggestions setting
            if (languageFunctionsSettings.autoAcceptSuggestions) {
              // Accept the propagated translation automatically
              matchingTu.target.translationToken = undefined;
            } else {
              // Mark as suggestion for review
              matchingTu.target.translationToken = TranslationToken.suggestion;
            }
          }

          propagatedIds.add(matchingTu.id);
        }
      }
    } else {
      throw new Error(`Translation unit with id ${translation.id} not found.`);
    }
  }

  const propagatedCount = propagatedIds.size;

  // Skip writing the file when nothing was submitted - avoids an unnecessary
  // re-serialization (and potential reformatting) of an unmodified document.
  if (translations.length > 0) {
    xliffDoc.toFileSync(
      filePath,
      languageFunctionsSettings.replaceSelfClosingXlfTags,
      languageFunctionsSettings.formatXml,
      languageFunctionsSettings.searchReplaceBeforeSaveXliff,
      "UTF8"
    );
  }

  const saveTranslatedTextsResult: ISaveTranslatedTextsResult = {
    fileName: path.basename(filePath),
    savedCount,
    propagatedCount,
    targetLanguage: xliffDoc.targetLanguage,
  };

  // Prepare telemetry data
  const telemetryData: ITelemetryData = {
    targetLanguage: xliffDoc.targetLanguage,
    savedCount,
    propagatedCount,
  };

  return {
    data: saveTranslatedTextsResult,
    telemetry: telemetryData,
  };
}

export interface IRefreshXlfResult {
  fileName: string;
  insertedTranslations: number;
  removedTranslations: number;
  updatedSources: number;
  updatedNotes: number;
  removedNotes: number;
  updatedMaxWidths: number;
  addedSuggestions: number;
  untranslatedCount: number;
  needsReviewCount: number;
}

/**
 * Core logic for refreshing XLF from generated XLF
 */
export async function refreshXlfFromGXlfCore(
  generatedXlfFilePath: string,
  targetXlfFilePath: string,
  settings: Settings
): Promise<ICoreResult<IRefreshXlfResult>> {
  // Validation
  if (!generatedXlfFilePath) {
    throw new Error(
      "The generated XLF file path parameter is required. Please provide an absolute path to the generated XLF file (*.g.xlf)."
    );
  }
  if (!fs.existsSync(generatedXlfFilePath)) {
    throw new Error(
      `The generated XLF file at path ${generatedXlfFilePath} does not exist. Please provide a valid file path.`
    );
  }
  if (!targetXlfFilePath) {
    throw new Error(
      "The target XLF file path parameter is required. Please provide an absolute path to the target XLF file."
    );
  }
  if (!fs.existsSync(targetXlfFilePath)) {
    throw new Error(
      `The target XLF file at path ${targetXlfFilePath} does not exist. Please provide a valid file path.`
    );
  }

  const languageFunctionsSettings = new LanguageFunctionsSettings(settings);
  // Get app manifest
  const appManifest = getAppManifestFromXlfPath(generatedXlfFilePath);

  // Use the existing XliffFunctions module with the private function
  const result = await XliffFunctions.refreshXlfFilesFromGXlf({
    gXlfFilePath: generatedXlfFilePath,
    targetXlfFilePath: targetXlfFilePath,
    languageFunctionsSettings,
    sortOnly: false,
    settings,
    appManifest,
  });

  const refreshXlfResult: IRefreshXlfResult = {
    fileName: path.basename(targetXlfFilePath),
    insertedTranslations: result.numberOfAddedTransUnitElements,
    removedTranslations: result.numberOfRemovedTransUnits,
    updatedSources: result.numberOfUpdatedSources,
    updatedNotes: result.numberOfUpdatedNotes,
    removedNotes: result.numberOfRemovedNotes,
    updatedMaxWidths: result.numberOfUpdatedMaxWidths,
    addedSuggestions: result.numberOfSuggestionsAdded,
    untranslatedCount: result.totalNumberOfNeedsTranslation,
    needsReviewCount: result.totalNumberOfNeedsReview,
  };

  // Prepare telemetry data (empty for refresh operation)
  const telemetryData: ITelemetryData = {};

  return {
    data: refreshXlfResult,
    telemetry: telemetryData,
  };
}

/**
 * Core logic for getting translated texts map
 */
export function getTranslatedTextsMapCore(
  filePath: string,
  offset = 0,
  limit: number,
  sourceLanguageFilePath?: string,
  sampling?: string
): ICoreResult<ITranslatedText[]> {
  // Validation
  if (!filePath) {
    throw new Error(
      "The File path parameter is required. Please provide an absolute path to an XLF file. The path must be absolute, not relative."
    );
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `The file at path ${filePath} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
    );
  }

  const useCustomSourceLanguage = sourceLanguageFilePath
    ? sourceLanguageFilePath !== ""
    : false;
  const defaultLanguage = "en-US";
  let sourceLanguage = defaultLanguage;

  let sourceXliffDoc: Xliff | undefined;
  if (useCustomSourceLanguage) {
    const sourceLanguageFilePathNonNull = sourceLanguageFilePath || "";
    if (!fs.existsSync(sourceLanguageFilePathNonNull)) {
      throw new Error(
        `The source language file at path ${sourceLanguageFilePathNonNull} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
      );
    }
    sourceXliffDoc = Xliff.fromFileSync(sourceLanguageFilePathNonNull);
    sourceLanguage = sourceXliffDoc.targetLanguage;
  }

  const xliffDoc = Xliff.fromFileSync(filePath);

  if (!xliffDoc) {
    throw new Error(
      `Failed to load XLIFF document from ${filePath}. Please ensure the file is a valid XLIFF file.`
    );
  }

  let counter = 0;
  const map = xliffDoc.translationMap();
  const response: ITranslatedText[] = [];

  const useEvenSampling = sampling === "even" && limit > 0 && limit < map.size;

  if (useEvenSampling) {
    const entries = Array.from(map.entries());
    const totalCount = entries.length;
    for (let i = 0; i < limit; i++) {
      const index = Math.floor((i * totalCount) / limit);
      const [key, item] = entries[index];
      let sourceText = key;
      let currentSourceLanguage = sourceLanguage;
      if (useCustomSourceLanguage) {
        const sourceTu = sourceXliffDoc?.getTransUnitsBySource(key)[0];
        if (sourceTu) {
          sourceText = sourceTu.target.textContent;
        } else {
          currentSourceLanguage = defaultLanguage;
        }
      }
      response.push({
        sourceText: sourceText,
        targetTexts: item,
        sourceLanguage: currentSourceLanguage,
      });
    }
  } else {
    map.forEach((item, key) => {
      counter++;
      if (counter - offset > limit && limit !== 0) {
        return;
      }
      if (counter > offset) {
        let sourceText = key;
        let currentSourceLanguage = sourceLanguage;
        if (useCustomSourceLanguage) {
          const sourceTu = sourceXliffDoc?.getTransUnitsBySource(key)[0];
          if (sourceTu) {
            sourceText = sourceTu.target.textContent;
          } else {
            currentSourceLanguage = defaultLanguage;
          }
        }
        response.push({
          sourceText: sourceText,
          targetTexts: item,
          sourceLanguage: currentSourceLanguage,
        });
      }
    });
  }

  // Prepare telemetry data
  const telemetryData: ITelemetryData = {
    sourceLanguage: sourceLanguage,
    targetLanguage: xliffDoc.targetLanguage,
    resultCount: response.length,
    offset: offset,
    limit: limit,
    sampling: sampling,
  };

  return {
    data: response,
    telemetry: telemetryData,
  };
}

/**
 * Core logic for getting translated texts by state
 */
export function getTranslatedTextsByStateCore(
  filePath: string,
  offset = 0,
  limit: number,
  translationStateFilter?: string,
  sourceText?: string,
  sourceLanguageFilePath?: string
): ICoreResult<ITranslatedTextWithState[]> {
  // Validation
  if (!filePath) {
    throw new Error(
      "The File path parameter is required. Please provide an absolute path to an XLF file. The path must be absolute, not relative."
    );
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `The file at path ${filePath} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
    );
  }

  const useCustomSourceLanguage = sourceLanguageFilePath
    ? sourceLanguageFilePath !== ""
    : false;
  const defaultLanguage = "en-US";
  let sourceLanguage = defaultLanguage;
  let sourceXliffDoc: Xliff | undefined;
  if (useCustomSourceLanguage) {
    const sourceLanguageFilePathNonNull = sourceLanguageFilePath || "";
    if (!fs.existsSync(sourceLanguageFilePathNonNull)) {
      throw new Error(
        `The source language file at path ${sourceLanguageFilePathNonNull} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
      );
    }
    sourceXliffDoc = Xliff.fromFileSync(sourceLanguageFilePathNonNull);
    sourceLanguage = sourceXliffDoc.targetLanguage;
  }

  const xliffDoc = Xliff.fromFileSync(filePath);

  if (!xliffDoc) {
    throw new Error(
      `Failed to load XLIFF document from ${filePath}. Please ensure the file is a valid XLIFF file.`
    );
  }
  let counter = 0;
  const translationsToExport = xliffDoc.transunit.filter((tu) =>
    shouldBeExported(tu, translationStateFilter, sourceText)
  );
  const response: ITranslatedTextWithState[] = [];
  translationsToExport.forEach((tu) => {
    counter++;
    if (counter - offset > limit && limit !== 0) {
      return;
    }
    if (counter > offset) {
      let sourceText = tu.source;
      let currentSourceLanguage = sourceLanguage;
      if (useCustomSourceLanguage) {
        const sourceTu = sourceXliffDoc?.getTransUnitById(tu.id);
        if (sourceTu) {
          sourceText = sourceTu.target.textContent;
        } else {
          currentSourceLanguage = defaultLanguage;
        }
      }
      let maxLength = undefined;
      if (tu.maxwidth) {
        maxLength = tu.maxwidth;
      }

      // Collect alternative translations if there are multiple targets
      let alternativeTranslations: string[] | undefined = undefined;
      if (tu.targets.length > 1) {
        alternativeTranslations = tu.targets
          .slice(1)
          .map((target) => target.textContent)
          .filter((text) => text !== ""); // Only include non-empty alternatives

        // If no valid alternatives after filtering, set to undefined
        if (alternativeTranslations.length === 0) {
          alternativeTranslations = undefined;
        }
      }

      response.push({
        id: tu.id,
        sourceText: sourceText,
        sourceLanguage: currentSourceLanguage,
        targetText: tu.target.textContent,
        alternativeTranslations: alternativeTranslations,
        maxLength: maxLength,
        comment: !tu.developerNote()
          ? undefined
          : tu.developerNoteContent() === ""
          ? undefined
          : tu.developerNoteContent(),
        reviewReason: getReviewReason(tu),
        translationState: getTranslationState(tu),
        context: tu.xliffGeneratorNoteContent(),
      });
    }
  });

  // Prepare telemetry data
  const telemetryData: ITelemetryData = {
    sourceLanguage: sourceLanguage,
    targetLanguage: xliffDoc.targetLanguage,
    resultCount: response.length,
    offset: offset,
    limit: limit,
    translationStateFilter: translationStateFilter || "all",
  };

  return {
    data: response,
    telemetry: telemetryData,
  };

  function shouldBeExported(
    tu: TransUnit,
    translationStateFilter: string | undefined,
    sourceText: string | undefined
  ): boolean {
    if (tu.target.textContent === "") {
      return false;
    }
    if (sourceText && tu.source !== sourceText) {
      return false; // Filter by source text if provided
    }
    switch (translationStateFilter) {
      case undefined:
      case "":
        return true;
      case "translated":
        return (
          tu.target.state === "translated" ||
          (!tu.target.state && !tu.target.translationToken)
        );
      case "needs-review":
        return tu.needsReview();
      case "final":
        return tu.targetState === TargetState.final;
      case "signed-off":
        return tu.targetState === TargetState.signedOff;
      default:
        throw new Error(
          `Invalid translation state filter: ${translationStateFilter}. Valid states are 'translated', 'needs-review', 'final','signed-off'. Skip this filter to include all translations.`
        );
    }
  }
}

/**
 * Core logic for finding texts by keyword/phrase or regex in the source or target text.
 * Returns the same shape as getTranslatedTextsByStateCore but matches by substring/regex
 * on the source or target text and includes untranslated units (when searching source only).
 */
export function getTextsByKeywordCore(
  filePath: string,
  offset = 0,
  limit: number,
  keyword: string,
  caseSensitive = false,
  isRegex = false,
  searchInTarget = false
): ICoreResult<ITranslatedTextWithState[]> {
  // Validation
  if (!filePath) {
    throw new Error(
      "The File path parameter is required. Please provide an absolute path to an XLF file. The path must be absolute, not relative."
    );
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `The file at path ${filePath} does not exist. Please provide a valid file path. The path must be absolute, not relative.`
    );
  }

  if (!keyword) {
    throw new Error(
      "The keyword parameter is required and must be a non-empty string."
    );
  }

  const xliffDoc = Xliff.fromFileSync(filePath);

  if (!xliffDoc) {
    throw new Error(
      `Failed to load XLIFF document from ${filePath}. Please ensure the file is a valid XLIFF file.`
    );
  }

  let counter = 0;
  const response: ITranslatedTextWithState[] = [];

  // Prepare matcher
  let regex: RegExp | undefined = undefined;
  if (isRegex) {
    try {
      regex = new RegExp(keyword, caseSensitive ? "" : "i");
    } catch (err) {
      throw new Error(
        `Invalid regular expression: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }

  const matches = xliffDoc.transunit.filter((tu) => {
    if (searchInTarget && !tu.target.textContent) {
      // Exclude untranslated units when searching in target
      return false;
    }
    const textToSearch = searchInTarget
      ? tu.target.textContent
      : tu.source || "";
    if (isRegex && regex) {
      return regex.test(textToSearch);
    }
    if (caseSensitive) {
      return textToSearch.includes(keyword);
    }
    return textToSearch.toLowerCase().includes(keyword.toLowerCase());
  });

  matches.forEach((tu) => {
    counter++;
    if (counter - offset > limit && limit !== 0) {
      return;
    }
    if (counter > offset) {
      let maxLength = undefined;
      if (tu.maxwidth) {
        maxLength = tu.maxwidth;
      }

      // Collect alternative translations if there are multiple targets
      let alternativeTranslations: string[] | undefined = undefined;
      if (tu.targets.length > 1) {
        alternativeTranslations = tu.targets
          .slice(1)
          .map((target) => target.textContent)
          .filter((text) => text !== ""); // Only include non-empty alternatives

        // If no valid alternatives after filtering, set to undefined
        if (alternativeTranslations.length === 0) {
          alternativeTranslations = undefined;
        }
      }

      response.push({
        id: tu.id,
        sourceText: tu.source,
        sourceLanguage: xliffDoc.sourceLanguage,
        targetText: tu.target.textContent,
        alternativeTranslations: alternativeTranslations,
        maxLength: maxLength,
        comment: !tu.developerNote()
          ? undefined
          : tu.developerNoteContent() === ""
          ? undefined
          : tu.developerNoteContent(),
        reviewReason: getReviewReason(tu),
        translationState: getTranslationState(tu),
        context: tu.xliffGeneratorNoteContent(),
      });
    }
  });

  const telemetryData: ITelemetryData = {
    targetLanguage: xliffDoc.targetLanguage,
    resultCount: response.length,
    offset: offset,
    limit: limit,
    keyword: keyword,
    caseSensitive: caseSensitive,
    isRegex: isRegex,
    searchInTarget: searchInTarget,
  };

  return {
    data: response,
    telemetry: telemetryData,
  };
}

/**
 * Gets the review reason based on NAB tokens and state qualifiers
 */
function getReviewReason(tu: TransUnit): string | undefined {
  if (tu.targetState === "" && tu.targetTranslationToken === "") {
    return undefined;
  }
  const reason = tu.customNoteContent(CustomNoteType.refreshXlfHint);
  if (reason !== "") {
    return reason;
  }
  const targetStateExplanations: Record<TargetState, string> = {
    [TargetState.final]:
      "The translation has been finalized and should not be modified.",
    [TargetState.needsAdaptation]:
      "The translation requires adaptation for non-textual content (like formatting or images).",
    [TargetState.needsL10n]:
      "The translation requires localization for both textual and non-textual content.",
    [TargetState.needsReviewAdaptation]:
      "The non-textual content in the translation needs review.",
    [TargetState.needsReviewL10n]:
      "Both the text and non-textual content need review for localization.",
    [TargetState.needsReviewTranslation]:
      "The translated text needs review before it can be considered final.",
    [TargetState.needsTranslation]: "The content still needs to be translated.",
    [TargetState.new]:
      "The translation unit is new and has not been processed yet.",
    [TargetState.signedOff]: "The translation has been reviewed and approved.",
    [TargetState.translated]:
      "The content has been translated but not yet reviewed or approved.",
  };
  const targetStateExplanation = tu.target.state
    ? targetStateExplanations[tu.target.state]
    : "";
  if (targetStateExplanation) {
    return targetStateExplanation;
  }
  return undefined;
}

function getTranslationState(tu: TransUnit): string | undefined {
  if (tu.targetState === "" && tu.targetTranslationToken === "") {
    return undefined;
  }
  switch (tu.target.translationToken) {
    case TranslationToken.review:
    case TranslationToken.suggestion:
      return "needs-review";
  }
  if (tu.targetState) {
    return tu.targetState;
  }

  return "translated"; // Not using target states, and have no translation token, so we assume it's translated.
}

/**
 * Core logic for creating a target XLF file
 */
export async function createTargetXlfFileCore(
  settings: Settings,
  gXlfPath: string,
  targetLanguage: string,
  matchBaseAppTranslation: boolean,
  appManifest: AppManifest
): Promise<
  ICoreResult<{
    numberOfMatches: number;
    targetXlfFilepath: string;
  }>
> {
  const result = await XliffFunctions.createTargetXlfFile(
    settings,
    gXlfPath,
    targetLanguage,
    matchBaseAppTranslation,
    appManifest
  );

  // Prepare telemetry data
  const telemetryData: ITelemetryData = {
    targetLanguage: targetLanguage,
    numberOfMatches: result.numberOfMatches,
    matchBaseAppTranslation: matchBaseAppTranslation,
  };

  return {
    data: result,
    telemetry: telemetryData,
  };
}
