#!/usr/bin/env node
// EAS pre-install hook: fails the production build before anything is compiled.
'use strict';
const { releaseErrors } = require('./releaseGuard');

const errors = releaseErrors(process.env);
if (errors.length) {
  console.error('\n✖ Production release guard failed:\n' + errors.map((e) => `  • ${e}`).join('\n') + '\n');
  process.exit(1);
}
console.log(`Release guard: ${process.env.EAS_BUILD_PROFILE ?? 'local'} OK`);
