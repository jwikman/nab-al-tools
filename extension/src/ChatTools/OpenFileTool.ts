import * as vscode from "vscode";
import * as path from "path";
import * as fs from "graceful-fs";
import * as Telemetry from "../Telemetry/Telemetry";

export interface IOpenFileParameters {
  /**
   * The absolute or relative file path, or a URI with a non-file scheme (e.g. `al-preview://`).
   * Absolute and relative paths are resolved on the filesystem.
   * Non-file URIs are passed directly to VS Code's document provider (no filesystem check).
   */
  filePath: string;
  /**
   * Optional line number to navigate to (1-based)
   */
  line?: number;
  /**
   * Optional column number to navigate to (1-based)
   */
  column?: number;
}

export interface IOpenFileResult {
  success: true;
  filePath: string;
  wasAlreadyOpen: boolean;
  line?: number;
  column?: number;
}

export class OpenFileTool
  implements vscode.LanguageModelTool<IOpenFileParameters> {
  async invoke(
    options: vscode.LanguageModelToolInvocationOptions<IOpenFileParameters>,
    _token: vscode.CancellationToken
  ): Promise<vscode.LanguageModelToolResult> {
    const params = options.input;

    try {
      // Check cancellation early
      if (_token.isCancellationRequested) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart("Operation cancelled by user."),
        ]);
      }

      // Validate required parameters
      if (!params.filePath) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart(
            "Error: filePath parameter is required."
          ),
        ]);
      }

      // Detect if filePath is a URI with a non-file scheme (e.g. al-preview://)
      const uriSchemeMatch = /^([a-zA-Z][a-zA-Z0-9+\-.]*):\/\//.exec(
        params.filePath
      );
      const isUriScheme =
        uriSchemeMatch !== null && uriSchemeMatch[1].toLowerCase() !== "file";

      let fileUri: vscode.Uri;
      let absolutePath: string;
      let isOpenInEditor: boolean;

      if (isUriScheme) {
        // Non-file URI (e.g. al-preview://): parse as-is, skip filesystem checks
        fileUri = vscode.Uri.parse(params.filePath, true);
        absolutePath = params.filePath;
        isOpenInEditor = vscode.window.visibleTextEditors.some(
          (editor) => editor.document.uri.toString() === fileUri.toString()
        );
      } else {
        // Handle relative paths by resolving them against workspace folders
        absolutePath = params.filePath;
        if (!path.isAbsolute(params.filePath)) {
          const workspaceFolders = vscode.workspace.workspaceFolders;
          if (!workspaceFolders || workspaceFolders.length === 0) {
            return new vscode.LanguageModelToolResult([
              new vscode.LanguageModelTextPart(
                "Error: No workspace is open to resolve relative path."
              ),
            ]);
          }
          absolutePath = path.resolve(
            workspaceFolders[0].uri.fsPath,
            params.filePath
          );
        }

        // Check if file exists
        if (!fs.existsSync(absolutePath)) {
          return new vscode.LanguageModelToolResult([
            new vscode.LanguageModelTextPart(
              `Error: File does not exist: "${absolutePath}"`
            ),
          ]);
        }

        fileUri = vscode.Uri.file(absolutePath);
        isOpenInEditor = vscode.window.visibleTextEditors.some(
          (editor) => editor.document.uri.toString() === fileUri.toString()
        );
      }

      // Check cancellation before async operations
      if (_token.isCancellationRequested) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart("Operation cancelled by user."),
        ]);
      }

      // Open the document (this will reuse existing document if already loaded;
      // for non-file URIs it triggers the registered TextDocumentContentProvider)
      const document = await vscode.workspace.openTextDocument(fileUri);

      // Check cancellation after first async operation
      if (_token.isCancellationRequested) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart("Operation cancelled by user."),
        ]);
      }

      // Show the document in editor (this will focus it if already open)
      const editor = await vscode.window.showTextDocument(document, {
        preserveFocus: false,
        preview: false,
      });

      // Check cancellation after second async operation
      if (_token.isCancellationRequested) {
        return new vscode.LanguageModelToolResult([
          new vscode.LanguageModelTextPart("Operation cancelled by user."),
        ]);
      }

      const hasLineNumber = params.line !== undefined && params.line > 0;

      // Navigate to specific position if specified
      if (hasLineNumber && params.line !== undefined) {
        const line = Math.max(0, params.line - 1); // Convert to 0-based
        const column = params.column ? Math.max(0, params.column - 1) : 0;
        const position = new vscode.Position(line, column);

        // Set cursor position
        editor.selection = new vscode.Selection(position, position);

        // Reveal the position
        editor.revealRange(
          editor.selection,
          vscode.TextEditorRevealType.InCenterIfOutsideViewport
        );
      }

      // Track telemetry
      Telemetry.trackEvent("OpenFileTool", {
        hasLineNumber: hasLineNumber,
        hasColumn: params.column !== undefined,
        wasAlreadyOpen: isOpenInEditor,
      });

      const openFileResult: IOpenFileResult = {
        success: true,
        filePath: absolutePath,
        wasAlreadyOpen: isOpenInEditor,
        ...(hasLineNumber &&
          params.line !== undefined && {
            line: params.line,
            ...(params.column !== undefined && { column: params.column }),
          }),
      };

      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(JSON.stringify(openFileResult)),
      ]);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(`Error: ${errorMessage}`),
      ]);
    }
  }

  async prepareInvocation(
    options: vscode.LanguageModelToolInvocationPrepareOptions<IOpenFileParameters>
  ): Promise<{
    invocationMessage: string;
    confirmationMessages: {
      title: string;
      message: vscode.MarkdownString;
    };
  }> {
    const params = options.input;
    const hasLineNumber = params.line !== undefined && params.line > 0;
    const positionText = hasLineNumber
      ? ` at line ${params.line}${
          params.column ? `, column ${params.column}` : ""
        }`
      : "";

    return {
      invocationMessage: `Opening file "${params.filePath}"${positionText}`,
      confirmationMessages: {
        title: "Open File",
        message: new vscode.MarkdownString(
          `Do you want to open and focus the file **${params.filePath}**${positionText}?`
        ),
      },
    };
  }
}
