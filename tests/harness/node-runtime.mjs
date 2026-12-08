import "fake-indexeddb/auto";
import { build } from "esbuild";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = fileURLToPath(new URL("../../", import.meta.url));

export async function withApplication(run) {
  // Keep the generated module below the repository so external packages resolve in Node.
  const temporary = await mkdtemp(join(dirname(fileURLToPath(import.meta.url)), ".runtime-"));
  const original = { fetch: globalThis.fetch, window: globalThis.window, FileReader: globalThis.FileReader };
  try {
    globalThis.window = { location: { origin: "http://dynasty.test" } };
    globalThis.FileReader = class {
      readAsText(blob) {
        blob.text().then(
          (result) => this.onload({ target: { result } }),
          (error) => this.onerror(error),
        );
      }
    };
    const publicRoot = resolve(root, "public");
    globalThis.fetch = async (input) => {
      const url = new URL(input, "http://dynasty.test");
      const path = resolve(publicRoot, "." + decodeURIComponent(url.pathname));
      if (url.origin !== "http://dynasty.test" || !path.startsWith(publicRoot + sep)) {
        throw new Error("Regression replay only reads bundled assets");
      }
      try {
        return new Response(await readFile(path));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        return new Response(null, { status: 404 });
      }
    };
    const outfile = join(temporary, "application.mjs");
    await build({
      entryPoints: [fileURLToPath(new URL("application.js", import.meta.url))],
      outfile, bundle: true, format: "esm", platform: "node", packages: "external",
      define: { "import.meta.env.BASE_URL": '"/"' },
      plugins: [{
        name: "renderer-asset-url",
        setup(builder) {
          builder.onResolve({ filter: /\?url&no-inline$/ }, ({ path }) => ({
            path, namespace: "renderer-asset-url",
          }));
          builder.onLoad({ filter: /.*/, namespace: "renderer-asset-url" }, () => ({
            contents: 'export default "/assets/byu.png";',
          }));
        },
      }],
    });
    const app = await import(pathToFileURL(outfile).href);
    try {
      return await run(app);
    } finally {
      await app.db.delete();
    }
  } finally {
    Object.assign(globalThis, original);
    await rm(temporary, { recursive: true, force: true });
  }
}
