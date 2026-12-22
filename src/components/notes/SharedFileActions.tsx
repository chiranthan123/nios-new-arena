"use client";

import React, { useEffect, useState } from "react";
import { SharedFile } from "@/lib/types/database";
import {
  Download,
  Eye,
  CheckCircle2,
  Clock,
  X,
  FileText,
  ExternalLink,
} from "lucide-react";

const DOWNLOADED_STORAGE_KEY = "literatrack_downloaded_files";

type DownloadMap = Record<string, string>; // fileId -> ISO timestamp

function readDownloadMap(): DownloadMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DOWNLOADED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DownloadMap) : {};
  } catch {
    return {};
  }
}

export function useDownloadedFiles() {
  const [downloadedMap, setDownloadedMap] = useState<DownloadMap>({});

  useEffect(() => {
    setDownloadedMap(readDownloadMap());

    const sync = () => setDownloadedMap(readDownloadMap());
    window.addEventListener("literatrack_downloads_changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("literatrack_downloads_changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const markDownloaded = (fileId: string) => {
    const next: DownloadMap = {
      ...readDownloadMap(),
      [fileId]: new Date().toISOString(),
    };
    try {
      localStorage.setItem(DOWNLOADED_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setDownloadedMap(next);
    window.dispatchEvent(new Event("literatrack_downloads_changed"));
  };

  const isDownloaded = (fileId: string) => Boolean(downloadedMap[fileId]);
  const getDownloadedAt = (fileId: string) => downloadedMap[fileId] || null;

  return { isDownloaded, getDownloadedAt, markDownloaded };
}

export function triggerFileDownload(file: SharedFile, markDownloaded: (id: string) => void) {
  if (!file.file_url) return;
  const link = document.createElement("a");
  link.href = file.file_url;
  link.download = file.file_name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  markDownloaded(file.id);
}

export function DownloadStatusBadge({
  downloaded,
  downloadedAt,
}: {
  downloaded: boolean;
  downloadedAt?: string | null;
}) {
  if (downloaded) {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
        title={downloadedAt ? `Downloaded on ${new Date(downloadedAt).toLocaleString()}` : "Downloaded"}
      >
        <CheckCircle2 className="w-3 h-3" />
        <span>Downloaded</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
      <Clock className="w-3 h-3" />
      <span>Needs Download</span>
    </span>
  );
}

function getPreviewKind(file: SharedFile): "image" | "pdf" | "video" | "audio" | "text" | "other" {
  const mime = (file.file_type || "").toLowerCase();
  const ext = (file.file_name.split(".").pop() || "").toLowerCase();

  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ext)) {
    return "image";
  }
  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }
  if (mime.startsWith("video/") || ["mp4", "webm", "mov", "ogg"].includes(ext)) {
    return "video";
  }
  if (mime.startsWith("audio/") || ["mp3", "wav", "m4a", "aac", "ogg"].includes(ext)) {
    return "audio";
  }
  if (
    mime.startsWith("text/") ||
    ["txt", "md", "csv", "json", "xml", "log", "js", "ts", "py", "html", "css"].includes(ext)
  ) {
    return "text";
  }
  return "other";
}

function formatSize(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FilePreviewModal({
  file,
  downloaded,
  downloadedAt,
  onDownload,
  onClose,
}: {
  file: SharedFile | null;
  downloaded: boolean;
  downloadedAt?: string | null;
  onDownload: (file: SharedFile) => void;
  onClose: () => void;
}) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);

  const kind = file ? getPreviewKind(file) : "other";

  useEffect(() => {
    if (!file || kind !== "text" || !file.file_url) {
      setTextContent(null);
      return;
    }

    let cancelled = false;
    setLoadingText(true);

    const loadText = async () => {
      try {
        if (file.file_url.startsWith("data:")) {
          const commaIdx = file.file_url.indexOf(",");
          if (commaIdx !== -1) {
            const meta = file.file_url.slice(0, commaIdx);
            const payload = file.file_url.slice(commaIdx + 1);
            const decoded = meta.includes(";base64")
              ? atob(payload)
              : decodeURIComponent(payload);
            if (!cancelled) setTextContent(decoded);
            return;
          }
        }
        const res = await fetch(file.file_url);
        const text = await res.text();
        if (!cancelled) setTextContent(text);
      } catch {
        if (!cancelled) setTextContent("Unable to load text preview. Please download the file to view it.");
      } finally {
        if (!cancelled) setLoadingText(false);
      }
    };

    loadText();
    return () => {
      cancelled = true;
    };
  }, [file, kind]);

  if (!file) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 truncate">{file.title}</h3>
              <DownloadStatusBadge downloaded={downloaded} downloadedAt={downloadedAt} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {file.file_name} • {formatSize(file.file_size)} • Shared by {file.uploaded_by_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preview Body */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[300px]">
          {kind === "image" && (
            <img
              src={file.file_url}
              alt={file.title}
              className="max-w-full max-h-[65vh] rounded-lg shadow-sm object-contain bg-white"
            />
          )}

          {kind === "pdf" && (
            <iframe
              src={file.file_url}
              title={file.title}
              className="w-full h-[65vh] rounded-lg border border-slate-300 bg-white"
            />
          )}

          {kind === "video" && (
            <video
              src={file.file_url}
              controls
              className="max-w-full max-h-[65vh] rounded-lg shadow-sm bg-black"
            />
          )}

          {kind === "audio" && (
            <div className="w-full max-w-md bg-white p-6 rounded-xl border border-slate-200 shadow-xs text-center space-y-4">
              <FileText className="w-10 h-10 text-purple-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-800 truncate">{file.file_name}</div>
              <audio src={file.file_url} controls className="w-full" />
            </div>
          )}

          {kind === "text" && (
            <div className="w-full h-full max-h-[65vh] bg-white rounded-lg border border-slate-200 p-4 overflow-auto">
              {loadingText ? (
                <div className="text-xs text-slate-400 text-center py-8">Loading preview...</div>
              ) : (
                <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                  {textContent || "Empty file."}
                </pre>
              )}
            </div>
          )}

          {kind === "other" && (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-md space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-900">Inline Preview Unavailable</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                This file type (<code>{file.file_type || file.file_name.split(".").pop()}</code>) cannot be rendered directly inside the browser. Click Download below to open it on your device.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            {file.file_url && !file.file_url.startsWith("data:") && (
              <a
                href={file.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Tab</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloaded ? "Download Again" : "Download File"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FileActionButtons({
  file,
  downloaded,
  onPreview,
  onDownload,
}: {
  file: SharedFile;
  downloaded: boolean;
  onPreview: (file: SharedFile) => void;
  onDownload: (file: SharedFile) => void;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={() => onPreview(file)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
      >
        <Eye className="w-3.5 h-3.5" />
        <span>Preview</span>
      </button>

      {file.file_url && (
        <button
          type="button"
          onClick={() => onDownload(file)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            downloaded
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
              : "bg-purple-600 text-white hover:bg-purple-700 shadow-xs"
          }`}
        >
          {downloaded ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Downloaded</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
