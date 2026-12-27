// Atomic widget-snapshot write + reload signal (FormX's widgetSnapshotWriter, iOS only).
// Full JSON goes to a temp file in the App Group, then moves onto the real path, so the widget never reads
// half a file. Without the shared container (Expo Go, a build without the entitlement) every call is a
// silent no-op.
import { reloadAllWidgets } from '../../modules/widget-refresh';
import { APP_GROUP, type WidgetSnapshot } from './snapshot';

const SNAPSHOT_FILENAME = 'widget-snapshot.json';
const TEMP_FILENAME = 'widget-snapshot.tmp.json';

type Fs = typeof import('expo-file-system');

function loadFs(): Fs | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-file-system') as Fs;
  } catch {
    return null;
  }
}

function sharedDir(fs: Fs) {
  try {
    return fs.Paths.appleSharedContainers[APP_GROUP] ?? null;
  } catch {
    return null;
  }
}

/** Writes the snapshot and asks WidgetKit to redraw. Returns whether a write happened. */
export async function writeWidgetSnapshot(snapshot: WidgetSnapshot): Promise<boolean> {
  const fs = loadFs();
  if (!fs) return false;
  try {
    const dir = sharedDir(fs);
    if (!dir) return false;
    const finalFile = new fs.File(dir, SNAPSHOT_FILENAME);
    const tempFile = new fs.File(dir, TEMP_FILENAME);
    if (tempFile.exists) tempFile.delete();
    tempFile.write(JSON.stringify(snapshot));
    // move() throws if the target exists; delete-then-move with no await between is the closest to an atomic rename.
    if (finalFile.exists) finalFile.delete();
    tempFile.move(finalFile);
    reloadAllWidgets();
    return true;
  } catch (e) {
    if (__DEV__) console.warn('[widgets] snapshot write failed', e);
    return false;
  }
}
