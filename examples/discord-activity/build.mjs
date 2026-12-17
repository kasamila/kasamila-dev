import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sdk = dirname(fileURLToPath(import.meta.resolve('@discord/embedded-app-sdk')));
const output = resolve(here, 'portal/web/portal/discord-activity/discord-sdk.js');

// Embedded SDK 2.5.0 imports a second, bundled copy of Zod 3 by relative path.
// An npm override alone cannot change those imports in the browser artifact.
const usePatchedZod = {
  name: 'discord-zod',
  setup(builder) {
    const bundled = resolve(sdk, 'lib/zod/lib/index.mjs');
    const patched = fileURLToPath(import.meta.resolve('zod'));
    builder.onResolve({filter: /\/lib\/zod\/lib\/index\.mjs$/}, args => {
      if (resolve(args.resolveDir, args.path) === bundled) return {path: patched};
    });
    // The generated module uses only named Zod methods. Avoid pulling all
    // locales into the Activity via its default namespace import.
    builder.onLoad({filter: /[\\/]schemas\.mjs$/}, async ({path}) => {
      if (path !== resolve(sdk, 'generated/schemas.mjs')) return;
      const source = await readFile(path, 'utf8');
      return {contents: source.replace("import z from '../lib/zod/", "import * as z from '../lib/zod/"), loader: 'js'};
    });
    builder.onLoad({filter: /[\\/]zodUtils\.mjs$/}, async ({path}) => {
      if (path !== resolve(sdk, 'utils/zodUtils.mjs')) return;
      const source = await readFile(path, 'utf8');
      // Zod 4 no longer exposes defaults as a private callable. Parse the
      // absent input through the schema to preserve Discord's unknown enums.
      const call = 'schema._def.defaultValue()';
      if (source.split(call).length !== 2) throw Error('Review Discord SDK default handling');
      return {contents: source.replace(call, 'schema.parse(undefined)'), loader: 'js'};
    });
  }
};

const result = await build({
  absWorkingDir: here, entryPoints: ['vendor-entry.mjs'], bundle: true, format: 'esm',
  target: 'es2022', minify: true, legalComments: 'eof', plugins: [usePatchedZod],
  metafile: true, write: false
});
const inputs = Object.keys(result.metafile.inputs);
if (!inputs.some(path => path.includes('node_modules/zod/v4/')) ||
    inputs.some(path => /\/lib\/zod\/|\/zod\/v3\//.test(path))) {
  throw Error('Expected only patched Zod 4 in the Discord bundle');
}
await writeFile(output, result.outputFiles[0].contents);
