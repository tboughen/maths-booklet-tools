import { cpSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanSource, fileManifest, assertEqual, json, save, sha256, digestObject, repository } from './common.mjs';
import { classify } from './classify.mjs';
import { validateInventory } from './inventory.mjs';

export const siteWorker = 'scripts/cloudflare/site-worker.mjs';
// The Worker and every module it imports; wrangler bundles them from the package's config folder.
export const siteWorkerFiles = [siteWorker, 'scripts/cloudflare/library-feedback.mjs', 'scripts/cloudflare/cover-requests.mjs', 'scripts/cloudflare/library-edits.mjs', 'scripts/cloudflare/adapt-requests.mjs', 'scripts/cloudflare/library-ideas.mjs', 'scripts/cloudflare/present-ink.mjs', 'scripts/cloudflare/pen-settings.mjs', 'scripts/cloudflare/teacher-settings.mjs', 'scripts/cloudflare/guest-access.mjs'];
export const policyFiles = ['scripts/cloudflare/release.ts', 'bankAssets.ts', 'bankSchemes.ts', 'bankCatalogueSplit.ts', 'bankData.ts', 'workedSolution.ts', 'scripts/bank/solution-files.ts', 'vite.config.ts'];
export const transformationId = root => digestObject(policyFiles.map(path => [path, sha256(readFileSync(resolve(root, path)))]));
export const verifierId = root => digestObject(['network.mjs', 'inventory.mjs', 'upload-core.mjs', 'common.mjs', 'cors-policy.mjs'].map(name => [name, sha256(readFileSync(resolve(root, 'scripts/cloudflare', name)))]));
export function packageRelease(root, { base, directory = resolve(root, 'cloudflare-release/package') } = {}) {
  const source = cleanSource(root);
  if (existsSync(resolve(directory, 'release.json'))) throw new Error('Release package already exists; choose a fresh output directory');
  const inventory = validateInventory(json(resolve(root, 'cloudflare-release/manifest.json')));
  if (inventory.sourceCommit !== source.commit) throw new Error('Built inventory has a different source commit');
  if (sha256(readFileSync(resolve(root, 'dist-cloudflare/bank/catalogue.json'))) !== inventory.catalogueSha256) throw new Error('Built catalogue differs from its inventory');
  if (existsSync(resolve(root, 'dist-cloudflare/bank/assets'))) throw new Error('Question objects must remain outside the website package');
  verifySchemeIndex(resolve(root, 'dist-cloudflare'), inventory);
  mkdirSync(directory, { recursive: true });
  cpSync(resolve(root, 'dist-cloudflare'), resolve(directory, 'site'), { recursive: true, dereference: false });
  mkdirSync(resolve(directory, 'config'), { recursive: true });
  for (const name of ['wrangler.jsonc', 'wrangler.preview.jsonc']) cpSync(resolve(root, name), resolve(directory, 'config', name));
  // Wrangler resolves `main` relative to the configuration file.
  mkdirSync(resolve(directory, 'config', 'scripts/cloudflare'), { recursive: true });
  for (const file of siteWorkerFiles) cpSync(resolve(root, file), resolve(directory, 'config', file));
  save(resolve(directory, 'inventory.json'), inventory);
  const inputs = { repository, sourceTree: source.tree, bankTree: source.bankTree, transformationId: transformationId(root), verifierId: verifierId(root), lockfile: sha256(readFileSync(resolve(root, 'package-lock.json'))), node: process.versions.node, serviceEvidenceVersion: 1, classification: classify(root, base) };
  const files = fileManifest(directory);
  const release = { schemaVersion: 1, releaseId: digestObject({ inputs, files }), sourceCommit: source.commit, createdAt: new Date().toISOString(), inputs, files };
  save(resolve(directory, 'release.json'), release);
  verifyPackage(directory);
  return release;
}
export function packageSourceQualification(root, { base, directory }) {
  const source = cleanSource(root), classification = classify(root, base);
  if (classification.website) throw Error('Website obligations require the website package');
  if (existsSync(directory)) throw Error('Source qualification package already exists');
  mkdirSync(directory, { recursive: true });
  const inputs = { repository, sourceTree: source.tree, bankTree: source.bankTree, transformationId: transformationId(root), verifierId: verifierId(root), lockfile: sha256(readFileSync(resolve(root, 'package-lock.json'))), node: process.versions.node, serviceEvidenceVersion: 1, classification };
  save(resolve(directory, 'source.json'), { sourceCommit: source.commit, inputs });
  const files = fileManifest(directory);
  const release = { schemaVersion: 1, kind: 'source-qualification', releaseId: digestObject({ inputs, files }), sourceCommit: source.commit, createdAt: new Date().toISOString(), inputs, files };
  save(resolve(directory, 'release.json'), release);
  assertEqual(cleanSource(root), source, 'Candidate moved while packaging');
  verifyQualificationPackage(directory);
  return release;
}
export const verifyQualificationPackage = directory => verifyPackage(directory, { allowSourceOnly: true });
export function verifyPackage(directory, { allowExpiredForRecovery = false, allowSourceOnly = false } = {}) {
  const release = json(resolve(directory, 'release.json'));
  if (release.schemaVersion !== 1 || release.inputs?.repository !== repository || !/^[a-f0-9]{64}$/.test(release.releaseId)) throw new Error('Unsupported release package or repository');
  const age = Date.now() - Date.parse(release.createdAt);
  if (!Number.isFinite(age) || age < -60000 || (!allowExpiredForRecovery && age > 90 * 86400000)) throw new Error('Release package has an invalid or expired creation time');
  const actual = fileManifest(directory);
  delete actual['release.json'];
  assertEqual(actual, release.files, 'Release package contains missing, extra or modified files');
  assertEqual(digestObject({ inputs: release.inputs, files: release.files }), release.releaseId, 'Release identity failed');
  if (release.kind === 'source-qualification') {
    if (!allowSourceOnly || release.inputs.classification.website) throw Error('Source qualification cannot be promoted as a website package');
    assertEqual(json(resolve(directory, 'source.json')), { sourceCommit: release.sourceCommit, inputs: release.inputs }, 'Source qualification identity differs');
    return release;
  }
  const inventory = validateInventory(json(resolve(directory, 'inventory.json')));
  if (sha256(readFileSync(resolve(directory, 'site/bank/catalogue.json'))) !== inventory.catalogueSha256) throw new Error('Packaged catalogue does not match inventory');
  // A recovery package published before the split (8 Nov 2026) has no index; anything newer must.
  verifySplitCatalogue(resolve(directory, 'site'), { allowUnsplit: allowExpiredForRecovery });
  verifySchemeIndex(resolve(directory, 'site'), inventory);
  return release;
}
// Every scheme the packaged index names must be an immutable JSON object in the inventory, so the
// page never points at a file the release did not upload. Older packages have no index.
export function verifySchemeIndex(site, inventory) {
  const file = resolve(site, 'bank/schemes.json');
  if (!existsSync(file)) return;
  const index = json(file), keys = new Set(inventory.assets.map(a => a.key));
  if (index.schemaVersion !== 1) throw new Error('Packaged scheme index is not version 1');
  for (const [id, key] of Object.entries(index)) {
    if (id === 'schemaVersion') continue;
    if (!/^bank\/assets\/sha256\/[a-f0-9]{64}\.json$/.test(key) || !keys.has(key)) throw new Error(`Packaged scheme ${id} is not in the inventory`);
  }
}
// The split catalogue (bankCatalogueSplit.ts) must describe the packaged catalogue: the same
// version, the same questions in order, and an existing detail file for every paper that holds
// exactly that paper's questions. `allowUnsplit` accepts a recovery package from before the split,
// which has no index at all; a package with an index is always checked in full.
export function verifySplitCatalogue(site, { allowUnsplit = false } = {}) {
  if (allowUnsplit && !existsSync(resolve(site, 'bank/catalogue-index.json'))) return;
  const catalogue = json(resolve(site, 'bank/catalogue.json')), index = json(resolve(site, 'bank/catalogue-index.json'));
  if (index.version !== catalogue.version || index.questions?.length !== catalogue.questions.length || index.questions.some((q, i) => q.id !== catalogue.questions[i].id)) throw new Error('Packaged catalogue index does not match the catalogue');
  for (const [paperId, path] of Object.entries(index.papers || {})) {
    if (!/^bank\/catalogue-papers\/[A-Za-z0-9_-]+\.[a-f0-9]{16}\.json$/.test(path) || !existsSync(resolve(site, path))) throw new Error(`Packaged catalogue detail for ${paperId} is missing`);
    const detail = json(resolve(site, path)), expected = catalogue.questions.filter(q => q.paperId === paperId).map(q => q.id);
    if (detail.version !== catalogue.version || detail.paperId !== paperId || JSON.stringify(Object.keys(detail.questions)) !== JSON.stringify(expected)) throw new Error(`Packaged catalogue detail for ${paperId} does not match the catalogue`);
  }
  if (catalogue.questions.some(q => !index.papers?.[q.paperId])) throw new Error('Packaged catalogue index is missing a paper');
}
export function validateSource(root, release) {
  const source = cleanSource(root);
  assertEqual(source.tree, release.inputs.sourceTree, 'Source checkout differs from the qualified tree');
  assertEqual(source.bankTree, release.inputs.bankTree, 'Question data differs from the qualified tree');
  assertEqual(verifierId(root), release.inputs.verifierId, 'Inventory verifier differs from the qualified policy');
  return source;
}
export function verifyReusableCatalogue(root, cache) {
  const source = cleanSource(root), metadata = verifyPackage(cache);
  validateReusableInputs(metadata.inputs, {
    bankTree: source.bankTree, transformationId: transformationId(root),
    lockfile: sha256(readFileSync(resolve(root, 'package-lock.json'))), node: process.versions.node,
  });
  const manifest = json(resolve(cache, 'inventory.json'));
  return { catalogueJson: readFileSync(resolve(cache, 'site/bank/catalogue.json'), 'utf8'), manifest: { ...manifest, sourceCommit: source.commit } };
}
export function validateReusableInputs(actual, expected) {
  for (const name of ['bankTree', 'transformationId', 'lockfile']) {
    if (!actual[name] || actual[name] !== expected[name]) throw new Error(`Reusable bank inventory has changed ${name}`);
  }
  if (!/^\d+\./.test(actual.node || '') || actual.node.split('.')[0] !== expected.node.split('.')[0]) throw new Error('Reusable bank inventory has changed Node major version');
}
