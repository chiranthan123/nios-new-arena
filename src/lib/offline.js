import { postSyncBatch } from './api.js';

const LEGACY_QUEUE_KEY = 'nios_pwa_offline_queue_v1';
const CACHE_KEY = 'nios_pwa_students_cache_v1';

export const NOTES_DB_NAME = 'nios_notes_db';
export const NOTES_DB_VERSION = 1;
export const NOTES_META_STORE = 'notes_meta';
export const NOTES_TEXT_STORE = 'notes_text';
export const MUTATION_QUEUE_STORE = 'mutation_queue';
export const NOTE_BLOB_CACHE_NAME = 'nios-note-blobs-v1';

let cachedDbPromise = null;

// ----------------------------------------------------------------------------
// Shared IndexedDB & ID Helpers (100% procedural, zero classes)
// ----------------------------------------------------------------------------

export function generateMutationId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `mut-${Date.now()}-${hex}`;
}

function normalizeNoteId(noteOrId) {
  if (noteOrId && typeof noteOrId === 'object') {
    return String(noteOrId.note_id ?? noteOrId.noteId ?? noteOrId.id ?? '').trim();
  }
  return String(noteOrId ?? '').trim();
}

export function buildOfflineBlobPath(noteId, checksum) {
  return `/__offline-notes/${String(noteId)}/${String(checksum).toLowerCase()}`;
}

function openNotesDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available in this environment'));
  }
  if (cachedDbPromise) {
    return cachedDbPromise;
  }

  cachedDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(NOTES_DB_NAME, NOTES_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(NOTES_META_STORE)) {
        const metaStore = db.createObjectStore(NOTES_META_STORE, { keyPath: 'note_id' });
        metaStore.createIndex('offline_status', 'offline_status', { unique: false });
        metaStore.createIndex('resource_type_code', 'resource_type_code', { unique: false });
      }
      if (!db.objectStoreNames.contains(NOTES_TEXT_STORE)) {
        db.createObjectStore(NOTES_TEXT_STORE, { keyPath: 'note_id' });
      }
      if (!db.objectStoreNames.contains(MUTATION_QUEUE_STORE)) {
        const queueStore = db.createObjectStore(MUTATION_QUEUE_STORE, {
          keyPath: 'client_mutation_id'
        });
        queueStore.createIndex('status', 'status', { unique: false });
        queueStore.createIndex('created_at', 'created_at', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error || new Error('Failed to open nios_notes_db'));
    };
  });

  return cachedDbPromise;
}

function idbRequestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function idbTxComplete(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

async function openBlobCache() {
  if (typeof caches === 'undefined') {
    throw new Error('Cache Storage API is not available in this environment');
  }
  return caches.open(NOTE_BLOB_CACHE_NAME);
}

// ----------------------------------------------------------------------------
// 1. IndexedDB Retry Queue (idempotent via client_mutation_id)
// ----------------------------------------------------------------------------

export async function enqueueMutation(type, payload = {}, options = {}) {
  const mutationType = String(type || '').trim();
  if (!mutationType) {
    throw new Error('Mutation type is required');
  }

  const clientMutationId = String(
    options.client_mutation_id || options.clientMutationId || generateMutationId()
  );
  const now = new Date().toISOString();

  const record = {
    client_mutation_id: clientMutationId,
    id: clientMutationId,
    type: mutationType,
    payload: payload && typeof payload === 'object' ? { ...payload } : {},
    status: 'pending',
    attempts: 0,
    last_error: null,
    created_at: now,
    updated_at: now
  };

  const db = await openNotesDb();
  const tx = db.transaction(MUTATION_QUEUE_STORE, 'readwrite');
  const store = tx.objectStore(MUTATION_QUEUE_STORE);
  await idbRequestToPromise(store.put(record));
  await idbTxComplete(tx);
  return record;
}

export async function listQueuedMutations() {
  const db = await openNotesDb();
  const tx = db.transaction(MUTATION_QUEUE_STORE, 'readonly');
  const store = tx.objectStore(MUTATION_QUEUE_STORE);
  const items = await idbRequestToPromise(store.getAll());
  await idbTxComplete(tx);

  return (Array.isArray(items) ? items : []).sort((a, b) =>
    String(a.created_at || '').localeCompare(String(b.created_at || ''))
  );
}

export async function clearMutation(clientMutationId) {
  const key = String(clientMutationId || '').trim();
  if (!key) return false;

  const db = await openNotesDb();
  const tx = db.transaction(MUTATION_QUEUE_STORE, 'readwrite');
  const store = tx.objectStore(MUTATION_QUEUE_STORE);
  await idbRequestToPromise(store.delete(key));
  await idbTxComplete(tx);
  return true;
}

async function markMutationAttempt(clientMutationId, errorMessage) {
  const db = await openNotesDb();
  const tx = db.transaction(MUTATION_QUEUE_STORE, 'readwrite');
  const store = tx.objectStore(MUTATION_QUEUE_STORE);
  const existing = await idbRequestToPromise(store.get(clientMutationId));
  if (existing) {
    existing.attempts = Number(existing.attempts || 0) + 1;
    existing.status = 'retry';
    existing.last_error = String(errorMessage || 'Sync failed');
    existing.updated_at = new Date().toISOString();
    await idbRequestToPromise(store.put(existing));
  }
  await idbTxComplete(tx);
}

export async function flushMutationQueue(options = {}) {
  const queue = await listQueuedMutations();
  if (queue.length === 0) {
    return { ok: true, syncedCount: 0, failedCount: 0, remaining: 0, results: [] };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      offline: true,
      syncedCount: 0,
      failedCount: 0,
      remaining: queue.length,
      results: []
    };
  }

  const events = queue.map((item) => ({
    id: item.client_mutation_id,
    client_mutation_id: item.client_mutation_id,
    type: item.type,
    payload: item.payload,
    created_at: item.created_at
  }));

  const submitFn = typeof options.submitFn === 'function' ? options.submitFn : postSyncBatch;

  let res;
  try {
    res = await submitFn(events);
  } catch (err) {
    const errText = err && err.message ? err.message : 'Network error during sync';
    for (const item of queue) {
      await markMutationAttempt(item.client_mutation_id, errText);
    }
    return {
      ok: false,
      syncedCount: 0,
      failedCount: queue.length,
      remaining: queue.length,
      error: errText,
      results: []
    };
  }

  const results = Array.isArray(res && res.data && res.data.results) ? res.data.results : [];
  if (res && res.ok && results.length === 0) {
    for (const item of queue) {
      await clearMutation(item.client_mutation_id);
    }
    return {
      ok: true,
      syncedCount: queue.length,
      failedCount: 0,
      remaining: 0,
      results: []
    };
  }

  let syncedCount = 0;
  let failedCount = 0;
  const resultMap = new Map();
  for (const row of results) {
    const rowId = String(row.client_mutation_id || row.id || '');
    if (rowId) resultMap.set(rowId, row);
  }

  for (const item of queue) {
    const outcome = resultMap.get(item.client_mutation_id);
    if (outcome && outcome.status === 'synced') {
      await clearMutation(item.client_mutation_id);
      syncedCount += 1;
    } else if (res && res.status === 207 && !outcome) {
      failedCount += 1;
      await markMutationAttempt(item.client_mutation_id, 'Missing server acknowledgement');
    } else {
      failedCount += 1;
      const errMsg =
        (outcome && outcome.error) || (res && res.error) || 'Mutation rejected or failed';
      await markMutationAttempt(item.client_mutation_id, errMsg);
    }
  }

  const remaining = (await listQueuedMutations()).length;
  return {
    ok: failedCount === 0,
    syncedCount,
    failedCount,
    remaining,
    results
  };
}

// ----------------------------------------------------------------------------
// 2. Offline Notes Cache (nios_notes_db + Cache Storage nios-note-blobs-v1)
// ----------------------------------------------------------------------------

export async function computeSha256Hex(blob) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto Subtle API is not available');
  }

  let buffer;
  if (blob instanceof ArrayBuffer) {
    buffer = blob;
  } else if (ArrayBuffer.isView(blob)) {
    buffer = blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength);
  } else if (blob && typeof blob.arrayBuffer === 'function') {
    buffer = await blob.arrayBuffer();
  } else {
    throw new Error('Expected a Blob, ArrayBuffer, or TypedArray');
  }

  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function syncNotesMetadata(notes = []) {
  if (!Array.isArray(notes)) {
    throw new Error('notes must be an array');
  }

  const db = await openNotesDb();
  const tx = db.transaction([NOTES_META_STORE, NOTES_TEXT_STORE], 'readwrite');
  const metaStore = tx.objectStore(NOTES_META_STORE);
  const textStore = tx.objectStore(NOTES_TEXT_STORE);

  const existingList = await idbRequestToPromise(metaStore.getAll());
  const existingMap = new Map();
  for (const row of existingList || []) {
    existingMap.set(String(row.note_id), row);
  }

  const seenIds = new Set();
  const now = new Date().toISOString();
  let upserted = 0;
  let markedStale = 0;

  for (const note of notes) {
    const noteId = normalizeNoteId(note);
    if (!noteId) continue;
    seenIds.add(noteId);

    const prev = existingMap.get(noteId) || null;
    const resourceTypeCode = String(
      note.resource_type_code || note.resourceTypeCode || 'text'
    ).toLowerCase();
    const isArchived = Boolean(note.is_archived || note.isArchived || note.is_published === false || note.isPublished === false);
    const incomingChecksum = String(note.sha256_checksum || note.sha256Checksum || '').toLowerCase();
    const bodyText = String(note.body_text ?? note.bodyText ?? '');
    const resourceUrl = String(note.resource_url ?? note.resourceUrl ?? '');
    const fileName = String(note.file_name ?? note.fileName ?? '');
    const mimeType = String(note.mime_type ?? note.mimeType ?? '');

    const hasSameBlob =
      Boolean(prev && prev.cache_key) &&
      (!incomingChecksum || prev.cached_checksum === incomingChecksum);

    let offlineStatus = prev ? prev.offline_status || 'uncached' : 'uncached';
    if (isArchived) {
      offlineStatus = 'stale';
      markedStale += 1;
    } else if (resourceTypeCode === 'text') {
      offlineStatus = 'ready';
    } else if (hasSameBlob && prev.offline_status === 'ready') {
      offlineStatus = 'ready';
    } else if (prev && prev.cache_key && incomingChecksum && prev.cached_checksum !== incomingChecksum) {
      offlineStatus = 'stale';
      markedStale += 1;
    }

    const metaRecord = {
      note_id: noteId,
      title: String(note.title || ''),
      resource_type_code: resourceTypeCode,
      resource_url: resourceUrl,
      file_name: fileName,
      mime_type: mimeType,
      sha256_checksum: incomingChecksum || (prev && prev.sha256_checksum) || '',
      cached_checksum: hasSameBlob ? prev.cached_checksum || '' : (prev && prev.cached_checksum) || '',
      cache_key: prev && prev.cache_key ? prev.cache_key : '',
      blob_size: prev && typeof prev.blob_size === 'number' ? prev.blob_size : 0,
      subject_id: note.subject_id ?? note.subjectId ?? null,
      topic_id: note.topic_id ?? note.topicId ?? null,
      is_pinned: Boolean(note.is_pinned || note.isPinned),
      is_archived: isArchived,
      offline_status: offlineStatus,
      updated_at: String(note.updated_at || note.updatedAt || now),
      synced_at: now,
      cached_at: prev && prev.cached_at ? prev.cached_at : null
    };

    await idbRequestToPromise(metaStore.put(metaRecord));
    upserted += 1;

    if (resourceTypeCode === 'text' || bodyText !== '') {
      await idbRequestToPromise(
        textStore.put({
          note_id: noteId,
          title: metaRecord.title,
          body_text: bodyText,
          updated_at: metaRecord.updated_at
        })
      );
    }
  }

  // Mark any previously cached note omitted from the server snapshot as 'stale'
  for (const [existingId, existingMeta] of existingMap.entries()) {
    if (!seenIds.has(existingId) && existingMeta.offline_status !== 'stale') {
      await idbRequestToPromise(
        metaStore.put({
          ...existingMeta,
          offline_status: 'stale',
          synced_at: now
        })
      );
      markedStale += 1;
    }
  }

  await idbTxComplete(tx);
  return { total: notes.length, upserted, markedStale };
}

export async function downloadAndVerifyNote(note, signedUrl) {
  const noteId = normalizeNoteId(note);
  if (!noteId) {
    throw new Error('note with id/note_id is required');
  }
  const downloadUrl = String(signedUrl || note.resource_url || note.resourceUrl || '').trim();
  if (!downloadUrl) {
    throw new Error('signedUrl is required to download note blob');
  }

  const response = await fetch(downloadUrl);
  if (!response.ok) {
    throw new Error(`Failed to download note (${response.status})`);
  }

  const blob = await response.blob();
  const actualChecksum = await computeSha256Hex(blob);
  const expectedChecksum = String(
    note.sha256_checksum || note.sha256Checksum || ''
  ).trim().toLowerCase();

  if (expectedChecksum && actualChecksum !== expectedChecksum) {
    // Persist error status without poisoning Cache Storage
    const errDb = await openNotesDb();
    const errTx = errDb.transaction(NOTES_META_STORE, 'readwrite');
    const errStore = errTx.objectStore(NOTES_META_STORE);
    const existingErr = (await idbRequestToPromise(errStore.get(noteId))) || { note_id: noteId };
    await idbRequestToPromise(
      errStore.put({
        ...existingErr,
        offline_status: 'error',
        last_error: 'SHA-256 checksum mismatch'
      })
    );
    await idbTxComplete(errTx);
    throw new Error(
      `SHA-256 checksum mismatch for note ${noteId} (expected ${expectedChecksum}, got ${actualChecksum})`
    );
  }

  const finalChecksum = expectedChecksum || actualChecksum;
  const cacheKey = buildOfflineBlobPath(noteId, finalChecksum);
  const mimeType = String(
    note.mime_type || note.mimeType || blob.type || response.headers.get('content-type') || 'application/octet-stream'
  );

  const db = await openNotesDb();
  const readTx = db.transaction(NOTES_META_STORE, 'readonly');
  const prevMeta = await idbRequestToPromise(readTx.objectStore(NOTES_META_STORE).get(noteId));
  await idbTxComplete(readTx);

  const cache = await openBlobCache();
  if (prevMeta && prevMeta.cache_key && prevMeta.cache_key !== cacheKey) {
    await cache.delete(prevMeta.cache_key);
  }

  await cache.put(
    cacheKey,
    new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(blob.size),
        'X-NIOS-Note-Id': noteId,
        'X-NIOS-Sha256': finalChecksum
      }
    })
  );

  const now = new Date().toISOString();
  const nextMeta = {
    note_id: noteId,
    title: String(note.title || (prevMeta && prevMeta.title) || ''),
    resource_type_code: String(
      note.resource_type_code || note.resourceTypeCode || (prevMeta && prevMeta.resource_type_code) || 'file'
    ).toLowerCase(),
    resource_url: String(note.resource_url ?? note.resourceUrl ?? (prevMeta && prevMeta.resource_url) ?? ''),
    file_name: String(note.file_name ?? note.fileName ?? (prevMeta && prevMeta.file_name) ?? ''),
    mime_type: mimeType,
    sha256_checksum: finalChecksum,
    cached_checksum: finalChecksum,
    cache_key: cacheKey,
    blob_size: blob.size,
    subject_id: note.subject_id ?? note.subjectId ?? (prevMeta && prevMeta.subject_id) ?? null,
    topic_id: note.topic_id ?? note.topicId ?? (prevMeta && prevMeta.topic_id) ?? null,
    is_pinned: Boolean(note.is_pinned ?? note.isPinned ?? (prevMeta && prevMeta.is_pinned)),
    is_archived: Boolean(note.is_archived ?? note.isArchived ?? false),
    offline_status: 'ready',
    last_error: null,
    updated_at: String(note.updated_at || note.updatedAt || (prevMeta && prevMeta.updated_at) || now),
    synced_at: (prevMeta && prevMeta.synced_at) || now,
    cached_at: now
  };

  const writeTx = db.transaction(NOTES_META_STORE, 'readwrite');
  await idbRequestToPromise(writeTx.objectStore(NOTES_META_STORE).put(nextMeta));
  await idbTxComplete(writeTx);

  return {
    ok: true,
    note_id: noteId,
    cache_key: cacheKey,
    sha256_checksum: finalChecksum,
    size: blob.size,
    offline_status: 'ready'
  };
}

export async function readOfflineNote(noteId) {
  const id = normalizeNoteId(noteId);
  if (!id) {
    return { kind: 'missing', note_id: '' };
  }

  const db = await openNotesDb();
  const tx = db.transaction([NOTES_META_STORE, NOTES_TEXT_STORE], 'readonly');
  const meta = await idbRequestToPromise(tx.objectStore(NOTES_META_STORE).get(id));
  const textRecord = await idbRequestToPromise(tx.objectStore(NOTES_TEXT_STORE).get(id));
  await idbTxComplete(tx);

  if (!meta) {
    return { kind: 'missing', note_id: id };
  }

  if (meta.resource_type_code === 'text') {
    if (textRecord) {
      return {
        kind: 'text',
        note_id: id,
        meta,
        text: textRecord.body_text,
        body_text: textRecord.body_text,
        stale: meta.offline_status === 'stale'
      };
    }
    return { kind: 'uncached', note_id: id, meta };
  }

  if (meta.cache_key && typeof caches !== 'undefined') {
    const cache = await openBlobCache();
    const matched = await cache.match(meta.cache_key);
    if (matched) {
      const blob = await matched.blob();
      return {
        kind: 'blob',
        note_id: id,
        meta,
        blob,
        cache_key: meta.cache_key,
        contentType: matched.headers.get('Content-Type') || meta.mime_type || 'application/octet-stream',
        stale: meta.offline_status === 'stale'
      };
    }
  }

  if (meta.resource_type_code === 'link' && meta.resource_url) {
    return {
      kind: 'link',
      note_id: id,
      meta,
      url: meta.resource_url,
      stale: meta.offline_status === 'stale'
    };
  }

  return { kind: 'uncached', note_id: id, meta };
}

export async function evictNoteBlob(noteId) {
  const id = normalizeNoteId(noteId);
  if (!id) {
    return { ok: false, note_id: '', evicted: false };
  }

  const db = await openNotesDb();
  const readTx = db.transaction(NOTES_META_STORE, 'readonly');
  const meta = await idbRequestToPromise(readTx.objectStore(NOTES_META_STORE).get(id));
  await idbTxComplete(readTx);

  let evicted = false;
  if (typeof caches !== 'undefined') {
    const cache = await openBlobCache();
    if (meta && meta.cache_key) {
      evicted = (await cache.delete(meta.cache_key)) || evicted;
    }
    const prefix = `/__offline-notes/${id}/`;
    const keys = await cache.keys();
    for (const req of keys) {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      if (pathname.startsWith(prefix)) {
        evicted = (await cache.delete(req)) || evicted;
      }
    }
  }

  if (meta) {
    const writeTx = db.transaction(NOTES_META_STORE, 'readwrite');
    await idbRequestToPromise(
      writeTx.objectStore(NOTES_META_STORE).put({
        ...meta,
        cache_key: '',
        cached_checksum: '',
        blob_size: 0,
        cached_at: null,
        offline_status: meta.resource_type_code === 'text' ? 'ready' : 'uncached'
      })
    );
    await idbTxComplete(writeTx);
  }

  return { ok: true, note_id: id, evicted };
}

export async function getOfflineStorageStats() {
  const db = await openNotesDb();
  const tx = db.transaction([NOTES_META_STORE, NOTES_TEXT_STORE, MUTATION_QUEUE_STORE], 'readonly');
  const metaList = (await idbRequestToPromise(tx.objectStore(NOTES_META_STORE).getAll())) || [];
  const textList = (await idbRequestToPromise(tx.objectStore(NOTES_TEXT_STORE).getAll())) || [];
  const queueList = (await idbRequestToPromise(tx.objectStore(MUTATION_QUEUE_STORE).getAll())) || [];
  await idbTxComplete(tx);

  let readyBlobCount = 0;
  let staleNoteCount = 0;
  let blobBytes = 0;
  for (const row of metaList) {
    if (row.offline_status === 'stale') staleNoteCount += 1;
    if (row.cache_key && row.offline_status === 'ready') {
      readyBlobCount += 1;
      blobBytes += Number(row.blob_size || 0);
    }
  }

  let cachedKeyCount = 0;
  if (typeof caches !== 'undefined') {
    const cache = await openBlobCache();
    cachedKeyCount = (await cache.keys()).length;
  }

  let quota = null;
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const estimate = await navigator.storage.estimate();
      quota = { usage: estimate.usage ?? null, quota: estimate.quota ?? null };
    } catch {
      quota = null;
    }
  }

  return {
    noteCount: metaList.length,
    textNoteCount: textList.length,
    readyBlobCount,
    staleNoteCount,
    blobBytes,
    cachedKeyCount,
    queuedMutations: queueList.length,
    quota
  };
}

// ----------------------------------------------------------------------------
// Backward-Compatible Sync/Cache Wrappers (used by interface/src/App.jsx)
// ----------------------------------------------------------------------------

export function readOfflineQueue() {
  try {
    const raw = localStorage.getItem(LEGACY_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(items) {
  localStorage.setItem(LEGACY_QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineEvent(type, payload) {
  const clientMutationId = generateMutationId();
  const queue = readOfflineQueue();
  const event = {
    id: clientMutationId,
    client_mutation_id: clientMutationId,
    type,
    payload,
    createdAt: new Date().toISOString()
  };
  writeOfflineQueue([...queue, event]);

  // Mirror into IndexedDB mutation queue when available
  if (typeof indexedDB !== 'undefined') {
    enqueueMutation(type, payload, { client_mutation_id: clientMutationId }).catch(() => {});
  }
  return event;
}

export function readCachedStudents() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCachedStudents(students) {
  if (Array.isArray(students)) {
    localStorage.setItem(CACHE_KEY, JSON.stringify(students));
  }
}

export async function flushOfflineQueue() {
  if (typeof indexedDB !== 'undefined') {
    const idbRes = await flushMutationQueue();
    if (idbRes.ok) {
      writeOfflineQueue([]);
    }
    return idbRes;
  }

  const queue = readOfflineQueue();
  if (queue.length === 0) {
    return { ok: true, syncedCount: 0, remaining: 0 };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, syncedCount: 0, remaining: queue.length, offline: true };
  }

  try {
    const res = await postSyncBatch(queue);
    if (res.ok) {
      writeOfflineQueue([]);
      return { ok: true, syncedCount: queue.length, remaining: 0 };
    }
    return { ok: false, syncedCount: 0, remaining: queue.length, error: res.error };
  } catch {
    return { ok: false, syncedCount: 0, remaining: queue.length };
  }
}
