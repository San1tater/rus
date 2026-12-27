'use strict';

/* Persistent, content-addressed PNG store. Version changes never imply a new blob cache. */
const ASSET_SCHEMA = 'wasteland-assets/v1';
const BLOB_CACHE = 'wasteland-asset-blobs-v1';
const META_CACHE = 'wasteland-asset-meta-v1';
const SCOPE_URL = new URL('./', self.registration.scope);
const INTERNAL_ROOT = new URL('.wasteland-assets/', SCOPE_URL).href;
const ACTIVE_KEY = INTERNAL_ROOT + 'active.json';
const OVERRIDES_KEY = INTERNAL_ROOT + 'overrides.json';
let assetUpdatePromise = null;
let overrideMutationPromise = Promise.resolve();

function blobKey(hash) {
  return INTERNAL_ROOT + 'blobs/' + hash;
}

async function readJson(key, fallback) {
  const cache = await caches.open(META_CACHE);
  const response = await cache.match(key);
  if (!response) return fallback;
  try { return await response.json(); } catch (error) { return fallback; }
}

async function writeJson(key, value) {
  const cache = await caches.open(META_CACHE);
  await cache.put(key, new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  }));
}

function mutateOverrides(mutator) {
  const pending = overrideMutationPromise.then(async function() {
    const overrides = await readJson(OVERRIDES_KEY, {});
    await mutator(overrides);
    await writeJson(OVERRIDES_KEY, overrides);
    return overrides;
  });
  overrideMutationPromise = pending.catch(function() { return null; });
  return pending;
}

function validManifest(manifest) {
  if (!manifest || manifest.schema !== ASSET_SCHEMA || typeof manifest.version !== 'string' ||
      !manifest.assets || typeof manifest.assets !== 'object') return false;
  for (const path of Object.keys(manifest.assets)) {
    const entry = manifest.assets[path];
    if (!/^[\w./@+-]+\.png$/i.test(path) || path.startsWith('/') || path.includes('..') ||
        !entry || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0) return false;
    const hashed = /^[0-9a-f]{64}$/.test(entry.sha256 || '');
    const unresolved = entry.source === true && entry.sha256 === null && entry.bytes === 0;
    if (!hashed && !unresolved) return false;
  }
  return true;
}

function logicalPath(url) {
  const scopePath = SCOPE_URL.pathname;
  if (!url.pathname.startsWith(scopePath)) return null;
  let path = url.pathname.slice(scopePath.length);
  try { path = decodeURIComponent(path); } catch (error) { return null; }
  if (!path || path.startsWith('/') || path.includes('..') || !/\.png$/i.test(path)) return null;
  return path;
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

async function storedBlob(hash) {
  const cache = await caches.open(BLOB_CACHE);
  return cache.match(blobKey(hash));
}

async function putBlob(hash, buffer) {
  const cache = await caches.open(BLOB_CACHE);
  await cache.put(blobKey(hash), new Response(buffer, {
    headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(buffer.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Wasteland-SHA256': hash
    }
  }));
}

async function fetchBlob(path, expectedHash, revision) {
  const url = new URL(path, SCOPE_URL);
  if (expectedHash) url.searchParams.set('asset', expectedHash);
  if (revision) url.searchParams.set('v', revision);
  const response = await fetch(url.href, { cache: 'no-store', credentials: 'same-origin' });
  if (!response.ok) throw new Error('Asset HTTP ' + response.status + ': ' + path);
  const buffer = await response.arrayBuffer();
  const signature = new Uint8Array(buffer, 0, Math.min(8, buffer.byteLength));
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (signature.length !== 8 || png.some(function(value, index) { return signature[index] !== value; })) {
    throw new Error('Asset is not a PNG: ' + path);
  }
  const actualHash = await sha256Hex(buffer);
  if (expectedHash && actualHash !== expectedHash) throw new Error('Asset hash mismatch: ' + path);
  await putBlob(actualHash, buffer);
  return { sha256: actualHash, bytes: buffer.byteLength };
}

async function downloadMissing(paths, manifest, previous, overrides) {
  const cache = await caches.open(BLOB_CACHE);
  const resolvedAssets = {};
  const queue = [], queuedHashes = new Set();
  const deferred = [];

  for (const path of paths) {
    const entry = manifest.assets[path];
    resolvedAssets[path] = Object.assign({}, entry);
    if (entry.sha256) {
      if (!queuedHashes.has(entry.sha256) && !await cache.match(blobKey(entry.sha256))) {
        queuedHashes.add(entry.sha256);
        queue.push(path);
      }
      continue;
    }

    /* Source-only paths keep their previously verified bytes. They are never
       redownloaded merely because the page or core world manifest reloaded. */
    const prior = previous && previous.assets && previous.assets[path];
    const sidecar = overrides && overrides[path];
    const priorRevision = prior && prior.revision || null;
    const sidecarRevision = sidecar && sidecar.revision || null;
    if (entry.optional && prior && prior.sha256 === null && prior.bytes === 0 && priorRevision === (entry.revision || null)) continue;
    const reusable = prior && prior.sha256 && priorRevision === (entry.revision || null) ? prior :
      sidecar && sidecar.sha256 && sidecarRevision === (entry.revision || null) ? sidecar : null;
    if (reusable && await cache.match(blobKey(reusable.sha256))) {
      resolvedAssets[path].sha256 = reusable.sha256;
      resolvedAssets[path].bytes = reusable.bytes;
    } else {
      queue.push(path);
    }
  }

  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      const path = queue[cursor++];
      const entry = manifest.assets[path];
      try {
        const downloaded = await fetchBlob(path, entry.sha256 || null, entry.revision || null);
        Object.assign(resolvedAssets[path], downloaded);
      } catch (error) {
        /* Named-weapon images have an intentional base-icon fallback. Other
           missing or corrupt files still abort activation atomically. */
        if (!entry.optional) throw error;
        deferred.push(path);
      }
    }
  }
  const workers = [];
  for (let i = 0; i < Math.min(6, queue.length); i++) workers.push(worker());
  await Promise.all(workers);
  return { assets: resolvedAssets, downloaded: queue.length - deferred.length, deferred: deferred.sort() };
}

async function pruneBlobs(active, overrides) {
  const keep = new Set();
  for (const path of Object.keys(active.assets)) keep.add(active.assets[path].sha256);
  for (const path of Object.keys(overrides)) keep.add(overrides[path].sha256);
  const cache = await caches.open(BLOB_CACHE);
  const keys = await cache.keys();
  let removed = 0;
  for (const request of keys) {
    const hash = request.url.slice(request.url.lastIndexOf('/') + 1);
    if (!keep.has(hash) && await cache.delete(request)) removed++;
  }
  return removed;
}

async function updateAssets(manifest, partial) {
  if (!validManifest(manifest)) throw new Error('Invalid asset manifest');
  if (assetUpdatePromise) return assetUpdatePromise;
  assetUpdatePromise = (async function() {
    const previous = await readJson(ACTIVE_KEY, null);
    let requested = manifest;
    if (partial && previous && previous.assets) {
      const merged = Object.assign({}, manifest.assets);
      for (const path of Object.keys(previous.assets)) {
        const entry = previous.assets[path];
        if (entry.source === true && !merged[path]) merged[path] = entry;
      }
      requested = Object.assign({}, manifest, {
        version: previous.coreVersion === manifest.version ? previous.version : manifest.version,
        assets: merged
      });
    }
    const paths = Object.keys(requested.assets);
    const existingOverrides = await readJson(OVERRIDES_KEY, {});
    const download = await downloadMissing(paths, requested, previous, existingOverrides);
    const resolved = Object.assign({}, requested, {
      coreVersion: requested.coreVersion || manifest.coreVersion || manifest.version,
      assets: download.assets
    });

    /* Serialize sidecar writers with activation so concurrent first-use PNGs
       cannot overwrite one another or be pruned before their mapping commits. */
    const overrides = await mutateOverrides(async function(current) {
      if (previous && previous.assets) {
        for (const path of Object.keys(previous.assets)) {
          if (!resolved.assets[path]) delete current[path];
        }
      }
      for (const path of paths) delete current[path];
    });

    /* This is the only active-version write and happens after every required
       fetch/hash. Optional fallbacks remain explicitly unresolved. */
    await writeJson(ACTIVE_KEY, resolved);
    const removed = await pruneBlobs(resolved, overrides);
    return {
      ok: true,
      version: resolved.version,
      previousVersion: previous && previous.version,
      assets: paths.length,
      downloaded: download.downloaded,
      unchanged: paths.length - download.downloaded - download.deferred.length,
      deferred: download.deferred,
      removed: removed,
      overrides: Object.keys(overrides).length,
      manifest: resolved
    };
  })();
  try { return await assetUpdatePromise; }
  finally { assetUpdatePromise = null; }
}

async function cacheNetworkAsset(request, path, expectedHash) {
  const response = await fetch(request, { cache: 'no-store' });
  if (!response.ok) return response;
  const buffer = await response.clone().arrayBuffer();
  const actualHash = await sha256Hex(buffer);
  if (expectedHash && actualHash !== expectedHash) {
    /* rev-sw-accept-replaced: 同名檔案被使用者替換後，內容雜湊必然改變。
       舊版直接 409，導致所有消耗品圖標讀不到。改為接受網路版本、更新該路徑的覆寫記錄，
       之後同一檔案就走新內容（離線時仍能讀到）。 */
    if (path) {
      await mutateOverrides(async function(overrides) {
        await putBlob(actualHash, buffer);
        overrides[path] = {
          sha256: actualHash,
          bytes: buffer.byteLength,
          group: 'runtime',
          revision: new URL(request.url).searchParams.get('v')
        };
      });
    } else {
      await putBlob(actualHash, buffer);
    }
    return storedBlob(actualHash);
  }
  if (!expectedHash && path) {
    await mutateOverrides(async function(overrides) {
      await putBlob(actualHash, buffer);
      overrides[path] = {
        sha256: actualHash,
        bytes: buffer.byteLength,
        group: 'runtime',
        revision: new URL(request.url).searchParams.get('v')
      };
    });
  } else {
    await putBlob(actualHash, buffer);
  }
  return storedBlob(actualHash);
}

async function resolveAsset(request) {
  const url = new URL(request.url);
  const path = logicalPath(url);
  if (!path) return fetch(request);
  const requestedHash = url.searchParams.get('asset'), requestedRevision = url.searchParams.get('v');
  const active = await readJson(ACTIVE_KEY, null), overrides = await readJson(OVERRIDES_KEY, {});
  const activeEntry = active && active.assets && active.assets[path], overrideEntry = overrides[path];
  /* 本地已有驗證內容且版本相同就先用；只有版本變更或沒有可用內容才連網。
     新版覆寫優先於舊 active，避免每次都拿舊版本號再重載一次。 */
  if (!requestedHash) {
    const matching = overrideEntry && (overrideEntry.revision || null) === requestedRevision ? overrideEntry :
      activeEntry && (activeEntry.revision || null) === requestedRevision ? activeEntry : null;
    if (matching && matching.sha256) {
      const local = await storedBlob(matching.sha256);
      if (local) return local;
    }
    try { return await cacheNetworkAsset(request, path, null); }
    catch (e) { /* 離線時繼續走下面的快取邏輯 */ }
  }
  if (requestedHash && /^[0-9a-f]{64}$/.test(requestedHash)) {
    const exact = await storedBlob(requestedHash);
    if (exact) return exact;
    return cacheNetworkAsset(request, path, requestedHash);
  }

  const entry = overrideEntry && overrideEntry.sha256 ? overrideEntry : activeEntry;
  if (entry && entry.sha256) {
    const local = await storedBlob(entry.sha256);
    if (local) return local;
    return cacheNetworkAsset(request, path, entry.sha256);
  }
  return cacheNetworkAsset(request, path, null);
}

self.addEventListener('install', function(event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !/\.png$/i.test(url.pathname)) return;
  event.respondWith(resolveAsset(event.request));
});

self.addEventListener('message', function(event) {
  const data = event.data || {};
  const port = event.ports && event.ports[0];
  if (!port) return;
  if (data.type === 'ASSET_UPDATE') {
    event.waitUntil(updateAssets(data.manifest, data.partial).then(function(result) {
      port.postMessage(result);
    }).catch(function(error) {
      port.postMessage({ ok: false, error: String(error && error.message || error) });
    }));
  } else if (data.type === 'ASSET_STATUS') {
    event.waitUntil((async function() {
      const active = await readJson(ACTIVE_KEY, null);
      const overrides = await readJson(OVERRIDES_KEY, {});
      const cache = await caches.open(BLOB_CACHE);
      const keys = await cache.keys();
      port.postMessage({
        ok: true,
        version: active && active.version,
        assets: active ? Object.keys(active.assets).length : 0,
        overrides: Object.keys(overrides).length,
        blobs: keys.length,
        updating: !!assetUpdatePromise
      });
    })());
  }
});
