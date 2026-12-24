// Production sport guard bridge (rule 11). app.config.ts (and the release check) are plain JS/TS loaders that
// can't import src/sports' TypeScript directly, so this compiles those files on the fly with the repo's own
// TypeScript, then runs src/sports/guard.ts. The rule itself lives in guard.ts (unit-tested).
'use strict';
const fs = require('fs');
const path = require('path');
const Module = require('module');

const SPORTS_DIR = path.join(__dirname, '..', 'src', 'sports');

/** @returns {string[]} errors for the production sport list (empty = OK). */
function productionSportErrors() {
  const ts = require('typescript');
  const prev = Module._extensions['.ts'];
  Module._extensions['.ts'] = (mod, filename) => {
    if (!filename.startsWith(SPORTS_DIR)) return prev ? prev(mod, filename) : mod._compile(fs.readFileSync(filename, 'utf8'), filename);
    const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
      fileName: filename,
    });
    mod._compile(out.outputText, filename);
  };
  try {
    return require(path.join(SPORTS_DIR, 'guard.ts')).productionSportErrors();
  } finally {
    if (prev) Module._extensions['.ts'] = prev; else delete Module._extensions['.ts'];
  }
}

module.exports = { productionSportErrors };
