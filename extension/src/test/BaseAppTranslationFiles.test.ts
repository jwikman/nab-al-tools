import * as assert from "assert";
import { writeFileSync, existsSync, unlinkSync } from "graceful-fs";
import * as path from "path";
import * as BaseAppTranslationFiles from "../externalresources/BaseAppTranslationFiles";
import * as XliffFunctions from "../XliffFunctions";

const WORKFLOW = process.env.GITHUB_ACTION; // Only run in GitHub Workflow

suite("Base App Translation Files Tests", function () {
  const TIMEOUT = 360000; // Take some time to download blobs on Ubuntu... and windows!

  test("BaseAppTranslationFiles.getBlobs()", async function () {
    if (!WORKFLOW) {
      this.skip();
    }
    this.timeout(TIMEOUT);
    const result = await BaseAppTranslationFiles.baseAppTranslationFiles.getBlobs(); // Gets all the blobs, and I mean aaaall of them.
    assert.deepStrictEqual(
      result.succeeded.length,
      25,
      "Unexpected number of files downloaded"
    );
    assert.deepStrictEqual(
      result.failed.length,
      0,
      "Unexpected number of downloads failed"
    );
  });

  test("localTranslationFiles", async function () {
    if (!WORKFLOW) {
      this.skip();
    }
    this.timeout(TIMEOUT);

    const result = await BaseAppTranslationFiles.baseAppTranslationFiles.getBlobs(
      ["sv-se"]
    );
    const localTranslationFiles = BaseAppTranslationFiles.localBaseAppTranslationFiles();
    assert.deepStrictEqual(
      result.succeeded.length,
      1,
      "Unexpected number of files downloaded"
    );
    assert.deepStrictEqual(
      result.failed.length,
      0,
      "Unexpected number of downloads failed"
    );
    assert.deepStrictEqual(
      localTranslationFiles === undefined || localTranslationFiles === null,
      false,
      "map should not be null or undefined"
    );
    assert.notDeepStrictEqual(
      localTranslationFiles.size,
      0,
      "Unexpected Map size"
    );
  });

  test("Workflow - LanguageFunctions.getBaseAppTranslationMap()", async function () {
    if (!WORKFLOW) {
      this.skip();
    }
    this.timeout(TIMEOUT);

    const map = await XliffFunctions.getBaseAppTranslationMap("fr-ca");
    assert.notDeepStrictEqual(
      map,
      undefined,
      "Expected map should not be undefined"
    );
    if (map !== undefined) {
      assert.deepStrictEqual(
        map?.size > 0,
        true,
        "Expected map size to be >0."
      );
    }
  });

  test("Workflow - LanguageFunctions.getBaseAppTranslationMap() - es-ES (issue #668)", async function () {
    if (!WORKFLOW) {
      this.skip();
    }
    this.timeout(TIMEOUT);

    // es-ES is only registered as "es-es_tradnl.json", not "es-es.json".
    const map = await XliffFunctions.getBaseAppTranslationMap("es-ES");
    assert.notDeepStrictEqual(
      map,
      undefined,
      "Expected map should not be undefined"
    );
    if (map !== undefined) {
      assert.deepStrictEqual(
        map?.size > 0,
        true,
        "Expected map size to be >0."
      );
    }
  });

  test("resolveBaseAppTranslationFilename() - exact match", function () {
    const filename = BaseAppTranslationFiles.resolveBaseAppTranslationFilename(
      "sv-se",
      ["sv-se.json", "da-dk.json"]
    );
    assert.strictEqual(filename, "sv-se.json");
  });

  test("resolveBaseAppTranslationFilename() - fallback to suffixed filename", function () {
    const filename = BaseAppTranslationFiles.resolveBaseAppTranslationFilename(
      "es-es",
      ["es-es_tradnl.json", "es-mx.json"]
    );
    assert.strictEqual(filename, "es-es_tradnl.json");
  });

  test("resolveBaseAppTranslationFilename() - no match", function () {
    const filename = BaseAppTranslationFiles.resolveBaseAppTranslationFilename(
      "klingon",
      ["sv-se.json", "es-es_tradnl.json"]
    );
    assert.strictEqual(filename, undefined);
  });

  test("getBaseAppTranslationMap - fallback to suffixed file (no network required)", async function () {
    const testFilePath = path.resolve(
      __dirname,
      "../externalresources/xx-yy_test.json"
    );
    writeFileSync(testFilePath, JSON.stringify({ hello: ["Hola"] }));
    try {
      const map = await XliffFunctions.getBaseAppTranslationMap("xx-yy");
      assert.notDeepStrictEqual(
        map,
        undefined,
        `Expected map to be resolved via the "xx-yy_test.json" fallback file`
      );
      assert.strictEqual(map?.size, 1, "Unexpected map size");
    } finally {
      if (existsSync(testFilePath)) {
        unlinkSync(testFilePath);
      }
    }
  });

  test("getBaseAppTranslationMap - Bad language code", async function () {
    const map = await XliffFunctions.getBaseAppTranslationMap("klingon");
    assert.strictEqual(map, undefined, "Do we support klingon now?");
  });

  test("getBaseAppTranslationMap - empty file", async function () {
    writeFileSync(
      path.resolve(__dirname, "../externalresources/en-au_broken.json"),
      ""
    );

    await assert.rejects(
      async () => {
        await XliffFunctions.getBaseAppTranslationMap("en-au_broken");
      },
      (err) => {
        assert.strictEqual(err.name, "Error");
        assert.strictEqual(
          err.message.match(
            /No content in file, file was deleted: ".*en-au_broken.json"\./
          ).length,
          1,
          "Unexpected error message."
        );
        return true;
      }
    );
  });

  test("getBaseAppTranslationMap - corrupt file", async function () {
    writeFileSync(
      path.resolve(__dirname, "../externalresources/en-au_broken.json"),
      '{ "broken": "json"'
    );

    await assert.rejects(
      async () => {
        await XliffFunctions.getBaseAppTranslationMap("en-au_broken");
      },
      (err) => {
        assert.strictEqual(err.name, "Error");
        assert.strictEqual(
          err.message.match(
            /Could not parse match file for "en-au_broken\.json"\. Message: Expected.*/
          ).length,
          1,
          `Unexpected error message: ${err.message}`
        );
        return true;
      }
    );
  });
});
