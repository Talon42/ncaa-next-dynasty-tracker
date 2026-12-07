import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readDynastyFolder, rememberDynastyFolder } from "../../electron/dynastyImportService.js";
import { sha256 } from "./fixtures.mjs";
import { timed } from "./report.mjs";

export async function testFolder(report, fixture) {
  const scope = { scenario: "desktop folder reader on disposable copy", fixture: fixture.name, sha256: fixture.sha256 };
  const duration = report.step(scope);
  const root = await mkdtemp(join(tmpdir(), "dynasty-reader-"));
  try {
    await timed(duration, "folder", async () => {
      const folder = join(root, "fixture");
      await mkdir(folder);
      await writeFile(join(folder, "BASLUS-21214DDyn0"), fixture.bytes);
      await writeFile(join(folder, "_pcsx2_metadata"), "ignored");
      const { token } = await rememberDynastyFolder(root, folder);
      report.equal("NATIVE-01", scope, sha256(await readDynastyFolder(root, token)), fixture.sha256);
      await rm(join(folder, "BASLUS-21214DDyn0"));
      let error;
      try { await readDynastyFolder(root, token); } catch (caught) { error = caught.message; }
      report.check("NATIVE-01", scope, Boolean(error?.match(/save was found|missing/i)),
        { expected: "missing save rejected", actual: error });
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
