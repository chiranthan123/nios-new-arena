export {
  NOTES_DB_NAME,
  NOTES_DB_VERSION,
  NOTES_META_STORE,
  NOTES_TEXT_STORE,
  NOTE_BLOB_CACHE_NAME,
  buildOfflineBlobPath,
  computeSha256Hex,
  syncNotesMetadata,
  downloadAndVerifyNote,
  readOfflineNote,
  evictNoteBlob,
  getOfflineStorageStats
} from './offline.js';
