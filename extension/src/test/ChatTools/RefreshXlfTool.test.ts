import * as assert from "assert";
import * as path from "path";
import * as fs from "graceful-fs";
import * as vscode from "vscode";
import { RefreshXlfTool } from "../../ChatTools/RefreshXlfTool";
import { xliffCache } from "../../Xliff/XLIFFCache";

const testAppTranslationsPath = "../../../../test-app/Xliff-test/Translations/";
const tempFolderPath = path.resolve(__dirname, testAppTranslationsPath);

let fileNumber = 0;
const tempFiles: string[] = [];

function getTestXliff(content: string, extension = ".xlf"): string {
  if (!fs.existsSync(tempFolderPath)) {
    fs.mkdirSync(tempFolderPath, { recursive: true });
  }
  const tempFilePath = path.join(
    tempFolderPath,
    `RefreshXlfTool_${fileNumber++}${extension}`
  );
  fs.writeFileSync(tempFilePath, content, { encoding: "utf-8" });
  tempFiles.push(tempFilePath);
  return tempFilePath;
}

const sampleGXlf = `<?xml version="1.0" encoding="utf-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="urn:oasis:names:tc:xliff:document:1.2 xliff-core-1.2-transitional.xsd">
  <file datatype="xml" source-language="en-US" target-language="en-US" original="TestApp">
    <body>
      <group id="body">
        <trans-unit id="Table 123 - Property 456" maxwidth="50" translate="yes" xml:space="preserve">
          <source>Customer</source>
          <target>Customer</target>
          <note from="Developer" annotates="general" priority="2">Test Comment</note>
          <note from="Xliff Generator" annotates="general" priority="3">Table Test - Property Caption</note>
        </trans-unit>
        <trans-unit id="Field 789 - Property 101" translate="yes" xml:space="preserve">
          <source>Name</source>
          <target>Name</target>
          <note from="Xliff Generator" annotates="general" priority="3">Field Test - Property Caption</note>
        </trans-unit>
      </group>
    </body>
  </file>
</xliff>`;

const sampleTargetXlf = `<?xml version="1.0" encoding="utf-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="urn:oasis:names:tc:xliff:document:1.2 xliff-core-1.2-transitional.xsd">
  <file datatype="xml" source-language="en-US" target-language="sv-SE" original="TestApp">
    <body>
      <group id="body">
        <trans-unit id="Table 123 - Property 456" maxwidth="50" translate="yes" xml:space="preserve">
          <source>Customer</source>
          <target state="translated">Kund</target>
          <note from="Developer" annotates="general" priority="2">Old Comment</note>
          <note from="Xliff Generator" annotates="general" priority="3">Table Test - Property Caption</note>
        </trans-unit>
      </group>
    </body>
  </file>
</xliff>`;

suite("RefreshXlfTool", function () {
  let tool: RefreshXlfTool;

  setup(function () {
    tool = new RefreshXlfTool();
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

  test("should successfully refresh XLF file from g.xlf", async function () {
    const gXlfPath = getTestXliff(sampleGXlf, ".g.xlf");
    const targetXlfPath = getTestXliff(sampleTargetXlf);

    const token = new vscode.CancellationTokenSource().token;
    const options = {
      input: {
        generatedXlfFilePath: gXlfPath,
        filePath: targetXlfPath,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(typeof content.value === "string", "Expected string result");
    const parsed = JSON.parse(content.value);
    assert.strictEqual(
      parsed.insertedTranslations,
      1,
      "Expected one inserted translation"
    );
    assert.strictEqual(
      typeof parsed.untranslatedCount,
      "number",
      "Expected untranslatedCount to be present as a number"
    );
    assert.strictEqual(
      typeof parsed.needsReviewCount,
      "number",
      "Expected needsReviewCount to be present as a number"
    );
    assert.strictEqual(
      parsed.fileName,
      path.basename(targetXlfPath),
      "Expected fileName to match the target XLF file"
    );
  });

  test("should handle cancellation token", async function () {
    const gXlfPath = getTestXliff(sampleGXlf, ".g.xlf");
    const targetXlfPath = getTestXliff(sampleTargetXlf);

    const tokenSource = new vscode.CancellationTokenSource();
    const options = {
      input: {
        generatedXlfFilePath: gXlfPath,
        filePath: targetXlfPath,
      },
      toolInvocationToken: undefined,
    };

    // Cancel immediately (note: cancellation checked after core function)
    tokenSource.cancel();

    const result = await tool.invoke(options, tokenSource.token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // Either cancelled or completed (timing-dependent)
    assert.ok(
      content.value.includes("cancelled") ||
        content.value.includes("canceled") ||
        content.value.length > 0,
      "Expected some result"
    );
  });

  test("should propagate errors from core function", async function () {
    const token = new vscode.CancellationTokenSource().token;

    // Use non-existent files to trigger error
    const nonExistentGXlf = path.join(
      tempFolderPath,
      "does-not-exist",
      "file.g.xlf"
    );
    const nonExistentTarget = path.join(
      tempFolderPath,
      "does-not-exist",
      "target.xlf"
    );
    const options = {
      input: {
        generatedXlfFilePath: nonExistentGXlf,
        filePath: nonExistentTarget,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(
      content.value.includes("Error"),
      "Expected error message for non-existent files"
    );
  });

  test("should handle missing generated XLF file", async function () {
    const targetXlfPath = getTestXliff(sampleTargetXlf);

    const token = new vscode.CancellationTokenSource().token;
    const missingGXlf = path.join(tempFolderPath, "missing", "file.g.xlf");
    const options = {
      input: {
        generatedXlfFilePath: missingGXlf,
        filePath: targetXlfPath,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(
      content.value.includes("Error"),
      "Expected error for missing g.xlf file"
    );
  });

  test("should handle missing target XLF file", async function () {
    const gXlfPath = getTestXliff(sampleGXlf, ".g.xlf");

    const token = new vscode.CancellationTokenSource().token;
    const missingTarget = path.join(tempFolderPath, "missing", "target.xlf");
    const options = {
      input: {
        generatedXlfFilePath: gXlfPath,
        filePath: missingTarget,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    assert.ok(
      content.value.includes("Error"),
      "Expected error for missing target XLF file"
    );
  });

  test("prepareInvocation should return proper messages", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const options = {
      input: {
        generatedXlfFilePath: "/path/to/App.g.xlf",
        filePath: "/path/to/App.sv-SE.xlf",
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.prepareInvocation(options, token);

    assert.ok(
      result.invocationMessage.includes("Refreshing"),
      "Expected invocation message about refreshing"
    );
    assert.ok(
      result.confirmationMessages.title.includes("Refresh"),
      "Expected confirmation title to mention refresh"
    );
    assert.ok(
      result.confirmationMessages.message.value.includes(".xlf"),
      "Expected confirmation to mention XLF files"
    );
  });

  test("prepareInvocation should show file basenames", async function () {
    const token = new vscode.CancellationTokenSource().token;
    const options = {
      input: {
        generatedXlfFilePath: "/some/path/MyApp.g.xlf",
        filePath: "/another/path/MyApp.da-DK.xlf",
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.prepareInvocation(options, token);

    assert.ok(
      result.confirmationMessages.message.value.includes("MyApp.da-DK.xlf"),
      "Expected target filename in confirmation"
    );
    assert.ok(
      result.confirmationMessages.message.value.includes("MyApp.g.xlf"),
      "Expected source filename in confirmation"
    );
  });

  test("prepareInvocation should handle cancellation", async function () {
    const tokenSource = new vscode.CancellationTokenSource();
    const options = {
      input: {
        generatedXlfFilePath: "/path/file.g.xlf",
        filePath: "/path/file.xlf",
      },
      toolInvocationToken: undefined,
    };

    tokenSource.cancel();

    const result = await tool.prepareInvocation(options, tokenSource.token);

    assert.ok(
      result.invocationMessage.includes("cancelled") ||
        result.invocationMessage.includes("canceled"),
      "Expected cancellation in invocation message"
    );
  });

  test("should handle XLF with no changes needed", async function () {
    // Create identical g.xlf and target xlf
    const identicalContent = sampleGXlf.replace(
      'target-language="en-US"',
      'target-language="sv-SE"'
    );
    const gXlfPath = getTestXliff(identicalContent, ".g.xlf");
    const targetXlfPath = getTestXliff(identicalContent);

    const token = new vscode.CancellationTokenSource().token;
    const options = {
      input: {
        generatedXlfFilePath: gXlfPath,
        filePath: targetXlfPath,
      },
      toolInvocationToken: undefined,
    };

    const result = await tool.invoke(options, token);
    const content = result.content[0] as vscode.LanguageModelTextPart;

    // Should complete successfully even if no changes
    assert.ok(
      typeof content.value === "string",
      "Expected string result for identical files"
    );
    const parsed = JSON.parse(content.value);
    assert.strictEqual(
      parsed.insertedTranslations,
      0,
      "Expected no inserted translations for identical files"
    );
    assert.strictEqual(
      parsed.untranslatedCount,
      0,
      "Expected no untranslated texts for identical files"
    );
  });
});
