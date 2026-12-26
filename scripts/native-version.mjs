// ============================================================================
// ONE VERSION NUMBER
// Copies the version in package.json into the iOS and Android projects.
//
// Workflow: change "version" in package.json, then run `npm run native:sync`,
// which calls this. Stores refuse an upload whose build number was already used,
// so raise the version for every upload. 5.1.2 becomes build 50102.
// ============================================================================
import { readFile, writeFile } from 'node:fs/promises';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const [major, minor, patch] = version.split('.').map(Number);
if ([major, minor, patch].some((n) => !Number.isInteger(n) || n > 99)) throw new Error(`Version ${version} must look like 5.1.2, each part 99 or less`);
const build = major * 10000 + minor * 100 + patch;

/** Replaces every match and fails loudly if there was nothing to replace. */
async function update(file, pairs) {
  let text = await readFile(file, 'utf8');
  for (const [pattern, value] of pairs) {
    if (!pattern.test(text)) throw new Error(`${file}: ${pattern} not found`);
    text = text.replaceAll(new RegExp(pattern, 'g'), value);
  }
  await writeFile(file, text);
}
await update('ios/App/App.xcodeproj/project.pbxproj', [
  [/MARKETING_VERSION = [^;]+;/, `MARKETING_VERSION = ${version};`],
  [/CURRENT_PROJECT_VERSION = [^;]+;/, `CURRENT_PROJECT_VERSION = ${build};`],
]);
await update('android/app/build.gradle', [
  [/versionCode \d+/, `versionCode ${build}`],
  [/versionName "[^"]+"/, `versionName "${version}"`],
]);
console.log(`Native projects set to ${version} (build ${build})`);
