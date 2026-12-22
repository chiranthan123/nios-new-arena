"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { DataService } from "@/lib/data-service";
import { SharedFile } from "@/lib/types/database";
import { formatDate } from "@/lib/utils";
import {
  useDownloadedFiles,
  triggerFileDownload,
  DownloadStatusBadge,
  FileActionButtons,
  FilePreviewModal,
} from "@/components/notes/SharedFileActions";
import { FileText, Search, FolderOpen } from "lucide-react";

function formatFileSize(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function StudentNotesPage() {
  const { studentData, demoMode } = useAuth();
  const { isDownloaded, getDownloadedAt, markDownloaded } = useDownloadedFiles();
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [previewFile, setPreviewFile] = useState<SharedFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");

  useEffect(() => {
    async function load() {
      setLoading(true);
      if (studentData) {
        const matched = await DataService.getSharedFilesForStudent(studentData, demoMode);
        setFiles(matched);
      } else {
        setFiles([]);
      }
      setLoading(false);
    }
    load();
  }, [studentData, demoMode]);

  const enrolledSubjects = studentData?.subjects || [];

  const filtered = files.filter((file) => {
    const matchesSearch =
      file.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.file_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (file.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.uploaded_by_name.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSubject =
      subjectFilter === "ALL" ||
      file.subject_ids.includes(subjectFilter) ||
      file.subject_codes.includes(subjectFilter);

    return matchesSearch && matchesSubject;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Notes & Study Files</h1>
          <p className="text-xs text-slate-500 mt-1">
            Showing only files shared for your course ({studentData?.education_level || "Enrolled Course"}) and enrolled subjects.
          </p>
        </div>

        {/* Search & Subject Filter */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, files, or teacher..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 text-slate-900"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto text-xs text-slate-600">
            <span>Subject:</span>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="bg-slate-50 border border-slate-300 text-slate-700 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-600"
            >
              <option value="ALL">All My Subjects</option>
              {enrolledSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Files List */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading your notes...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FolderOpen className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">No notes shared yet</div>
              <p className="text-xs text-slate-400">
                Files uploaded by your teachers for your enrolled subjects will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((file) => (
                <div
                  key={file.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="font-bold text-slate-900 text-sm truncate">{file.title}</div>
                        <DownloadStatusBadge
                          downloaded={isDownloaded(file.id)}
                          downloadedAt={getDownloadedAt(file.id)}
                        />
                      </div>
                      {file.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{file.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {file.subject_names.map((name, idx) => (
                          <span
                            key={`${file.id}-${idx}`}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1.5">
                        {file.file_name} • {formatFileSize(file.file_size)} • Shared by{" "}
                        {file.uploaded_by_name} on {formatDate(file.created_at)}
                      </div>
                    </div>
                  </div>

                  <FileActionButtons
                    file={file}
                    downloaded={isDownloaded(file.id)}
                    onPreview={setPreviewFile}
                    onDownload={(f) => triggerFileDownload(f, markDownloaded)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <FilePreviewModal
        file={previewFile}
        downloaded={previewFile ? isDownloaded(previewFile.id) : false}
        downloadedAt={previewFile ? getDownloadedAt(previewFile.id) : null}
        onDownload={(f) => triggerFileDownload(f, markDownloaded)}
        onClose={() => setPreviewFile(null)}
      />
    </AppShell>
  );
}
