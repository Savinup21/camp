// iOS Google Sign-In needs its client id reversed as a URL scheme:
// "123-abc.apps.googleusercontent.com" → "com.googleusercontent.apps.123-abc". Used by app.config.ts; tested.
'use strict';

/** @param {string | undefined} iosClientId */
function googleUrlScheme(iosClientId) {
  const id = (iosClientId ?? '').trim();
  const m = id.match(/^([\w-]+)\.apps\.googleusercontent\.com$/);
  return m ? `com.googleusercontent.apps.${m[1]}` : null;
}

module.exports = { googleUrlScheme };
