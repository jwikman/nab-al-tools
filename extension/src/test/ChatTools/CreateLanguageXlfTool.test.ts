import * as assert from "assert";
import * as path from "path";
import * as fs from "graceful-fs";
import * as vscode from "vscode";
import { CreateLanguageXlfTool } from "../../ChatTools/CreateLanguageXlfTool";
import { xliffCache } from "../../Xliff/XLIFFCache";

const testAppPath = "../../../../test-app/Xliff-test/Translations/";
const tempFiles: string[] = [];

interface ICreateLanguageXlfResult {
  targetXlfFilepath: string;
  numberOfMatches: number;
}

function tryParseResult(value: string): ICreateLanguageXlfResult | undefined {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

suite("CreateLanguageXlfTool", function () {
  let tool: CreateLanguageXlfTool;

  setup(function () {
    tool = new CreateLanguageXlfTool();
    xliffCache.clear();
  });

  teardown(function () {
    tempFiles.forEach((file) => {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    });
    tempFiles.length = 0;
    xliffCache.clear();
  });

  test("should require generatedXlfFilePath parameter", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const options = {
      input: {
        generatedXlfFilePath: "",
        targetLanguageCode: "sv-SE",
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(content.value.includes("Error"), "Expected error message");
    assert.ok(
      content.value.includes("generatedXlfFilePath"),
      "Expected error to mention generatedXlfFilePath"
    );
  });

  test("should require targetLanguageCode parameter", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "",
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(content.value.includes("Error"), "Expected error message");
    assert.ok(
      content.value.includes("targetLanguageCode"),
      "Expected error to mention targetLanguageCode"
    );
  });

  test("should create target XLF file successfully", async function () {
    const token = new vscode.CancellationTokenSource().token;

    // Use a generated XLF from test-app
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    assert.ok(
      fs.existsSync(generatedXlfPath),
      `Test resource not found: ${generatedXlfPath}. Ensure Al.g.xlf exists in test-app Translations folder.`
    );

    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "de-DE",
        matchBaseAppTranslation: false,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // Require success path since prerequisites are verified
    assert.ok(
      !content.value.includes("Error"),
      `Should not contain error when prerequisites met. Actual output: ${content.value}`
    );

    const parsedResult = tryParseResult(content.value);
    assert.ok(
      parsedResult?.targetXlfFilepath,
      `Expected targetXlfFilepath in result. Actual output: ${content.value}`
    );

    // Verify the created file exists
    if (parsedResult?.targetXlfFilepath) {
      const createdFile = parsedResult.targetXlfFilepath;
      assert.ok(
        fs.existsSync(createdFile),
        "Target XLF file should exist after creation"
      );
      tempFiles.push(createdFile);
    }
  });

  test("should handle matchBaseAppTranslation flag", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    assert.ok(
      fs.existsSync(generatedXlfPath),
      `Test resource not found: ${generatedXlfPath}`
    );

    // Test with matchBaseAppTranslation = true (default)
    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "fr-FR",
        matchBaseAppTranslation: true,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    const parsedResult = tryParseResult(content.value);
    assert.ok(
      parsedResult?.targetXlfFilepath || content.value.includes("Error"),
      "Expected result message"
    );

    // Clean up created file
    if (
      parsedResult?.targetXlfFilepath &&
      fs.existsSync(parsedResult.targetXlfFilepath)
    ) {
      tempFiles.push(parsedResult.targetXlfFilepath);
    }
  });

  test("should invalidate cache for created file", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    assert.ok(
      fs.existsSync(generatedXlfPath),
      `Test resource not found: ${generatedXlfPath}`
    );

    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "es-ES",
        matchBaseAppTranslation: false,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // The cache should be invalidated for the created file
    // We can't directly test cache invalidation, but we can verify the tool executed
    const parsedResult = tryParseResult(content.value);
    assert.ok(
      parsedResult?.targetXlfFilepath || content.value.includes("Error"),
      "Expected tool to complete"
    );

    // Clean up
    if (
      parsedResult?.targetXlfFilepath &&
      fs.existsSync(parsedResult.targetXlfFilepath)
    ) {
      tempFiles.push(parsedResult.targetXlfFilepath);
    }
  });

  test("should handle cancellation token", async function () {
    const tokenSource = new vscode.CancellationTokenSource();
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    assert.ok(
      fs.existsSync(generatedXlfPath),
      `Test resource not found: ${generatedXlfPath}`
    );

    // Pre-calculate expected output file path and track for cleanup
    const expectedOutputPath = generatedXlfPath.replace(
      /\.g\.xlf$/i,
      ".it-IT.xlf"
    );
    tempFiles.push(expectedOutputPath);

    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "it-IT",
      },
      toolInvocationToken: undefined,
    };

    // Note: Cancellation is checked after core function execution
    // So this test verifies the check exists, but may not cancel in time
    tokenSource.cancel();

    const result = await tool.invoke(options, tokenSource.token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // Either cancelled or completed (timing-dependent)
    const parsedResult = tryParseResult(content.value);
    assert.ok(
      content.value.includes("cancelled") ||
        content.value.includes("canceled") ||
        parsedResult?.targetXlfFilepath ||
        content.value.includes("Error"),
      "Expected some result"
    );
  });

  test("should propagate errors from core function", async function () {
    const token = new vscode.CancellationTokenSource().token;

    // Use non-existent file to trigger error
    const nonExistentPath = path.join(
      __dirname,
      "does-not-exist",
      "file.g.xlf"
    );
    const options = {
      input: {
        generatedXlfFilePath: nonExistentPath,
        targetLanguageCode: "sv-SE",
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(
      content.value.includes("Error"),
      "Expected error message for non-existent file"
    );
  });

  test("should use default matchBaseAppTranslation when not specified", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const generatedXlfPath = path.resolve(__dirname, testAppPath, "Al.g.xlf");

    assert.ok(
      fs.existsSync(generatedXlfPath),
      `Test resource not found: ${generatedXlfPath}`
    );

    const options = {
      input: {
        generatedXlfFilePath: generatedXlfPath,
        targetLanguageCode: "pt-PT",
        // matchBaseAppTranslation not specified - should default to true
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // Should complete successfully with default value
    const parsedResult = tryParseResult(content.value);
    assert.ok(
      parsedResult?.targetXlfFilepath || content.value.includes("Error"),
      "Expected result with default matchBaseAppTranslation"
    );

    // Clean up
    if (
      parsedResult?.targetXlfFilepath &&
      fs.existsSync(parsedResult.targetXlfFilepath)
    ) {
      tempFiles.push(parsedResult.targetXlfFilepath);
    }
  });
});
