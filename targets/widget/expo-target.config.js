/**
 * Camp widget extension (@bacons/apple-targets) — FormX's nutrition widget, ported 2026-12-27.
 *
 * The widget is a dumb renderer: the app writes widget-snapshot.json into the shared App Group
 * (src/widgets/writer.ts) and Swift only reads and draws it. No food math lives here.
 * The App Group is mirrored from app.config.ts (ios.entitlements), so it is named in one place.
 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'CampWidget',
  deploymentTarget: '17.0',
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
