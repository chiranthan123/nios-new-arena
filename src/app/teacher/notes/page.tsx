"use client";

import React, { useEffect, useState, useRef } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { DataService } from "@/lib/data-service";
import { SharedFile, Student, Subject } from "@/lib/types/database";
import { formatDate } from "@/lib/utils";
import {
  useDownloadedFiles,
  triggerFileDownload,
  DownloadStatusBadge,
  FileActionButtons,
  FilePreviewModal,
} from "@/components/notes/SharedFileActions";
import {
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Users,
  FolderOpen,
  Paperclip,
} from "lucide-react";

const EDUCATION_LEVELS = ["Secondary (Class 10)", "Senior Secondary (Class 12)"];

function formatFileSize(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TeacherSharedNotesPage() {
  const { teacherData, profile, demoMode } = useAuth();
  const { isDownloaded, getDownloadedAt, markDownloaded } = useDownloadedFiles();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewFile, setPreviewFile] = useState<SharedFile | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedLevels, setSelectedLevels] = useState<string[]>(["Secondary (Class 10)"]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [subs, stus, shared] = await Promise.all([
      DataService.getSubjects(),
      DataService.getStudents(demoMode),
      DataService.getSharedFiles(demoMode),
    ]);
    setSubjects(subs);
    setStudents(stus);
    setFiles(shared);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [demoMode]);

  const toggleLevel = (level: string) => {
    setSelectedLevels((prev) => {
      const next = prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level];
      // Deselect subjects that no longer belong to any checked level
      setSelectedSubjectIds((curr) =>
        curr.filter((sid) => {
          const sub = subjects.find((s) => s.id === sid);
          return sub && next.includes(sub.education_level);
        })
      );
      return next;
    });
  };

  const toggleSubject = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  // Subjects available under the selected courses/education levels
  const visibleSubjects = subjects.filter((s) => selectedLevels.includes(s.education_level));

  const selectAllVisibleSubjects = () => {
    setSelectedSubjectIds(visibleSubjects.map((s) => s.id));
  };

  const clearSubjects = () => {
    setSelectedSubjectIds([]);
  };

  // Calculate how many students match each subject and total unique reach
  const getStudentCountForSubject = (sub: Subject) =>
    students.filter(
      (stu) =>
        stu.admission_status === "active" &&
        stu.education_level === sub.education_level &&
        stu.subjects?.some((s) => s.id === sub.id || s.code === sub.code)
    ).length;

  const totalReachStudents = students.filter((stu) => {
    if (stu.admission_status !== "active") return false;
    if (!selectedLevels.includes(stu.education_level)) return false;
    return stu.subjects?.some((s) => selectedSubjectIds.includes(s.id));
  }).length;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setWarning(null);

    if (!title.trim()) {
      setError("Please enter a title for the note or file.");
      return;
    }
    if (!selectedFile) {
      setError("Please select a file to upload.");
      return;
    }
    if (selectedLevels.length === 0) {
      setError("Please select at least one course / education level.");
      return;
    }
    if (selectedSubjectIds.length === 0) {
      setError("Please check at least one subject so students can receive this file.");
      return;
    }

    setUploading(true);
    try {
      const chosenSubjects = subjects.filter((s) => selectedSubjectIds.includes(s.id));
      const res = await DataService.uploadSharedFile({
        title: title.trim(),
        description: description.trim() || undefined,
        file: selectedFile,
        educationLevels: selectedLevels,
        subjects: chosenSubjects,
        teacherId: teacherData?.id || profile?.id || "tch-1",
        teacherName: teacherData?.full_name || profile?.full_name || "Faculty",
        isDemo: demoMode,
      });

      setFiles((prev) => [res.file, ...prev]);
      setTitle("");
      setDescription("");
      setSelectedFile(null);
      setSelectedSubjectIds([]);
      if (fileInputRef.current) fileInputRef.current.value = "";

      setSuccess(
        res.savedToSupabase
          ? `Shared "${res.file.title}" to Supabase Storage for ${chosenSubjects.length} subject(s).`
          : `Shared "${res.file.title}" for ${chosenSubjects.length} subject(s).`
      );
      if (res.warning) {
        setWarning(res.warning);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to share file.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (file: SharedFile) => {
    await DataService.deleteSharedFile(file);
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Shared Notes & Files</h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload study material of any file type and choose exactly which course and subject students receive it.
          </p>
        </div>

        {/* Upload Form Card */}
        <form
          onSubmit={handleUpload}
          className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-5"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Share a New File</h2>
              <p className="text-[11px] text-slate-500">
                Supports any file type (PDF, DOCX, PPTX, XLSX, images, audio, video, ZIP, code, etc.)
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {warning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{warning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 — Trigonometry Notes"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Choose File (Any Type) *
              </label>
              <div className="relative flex items-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  required
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 border border-slate-300 rounded-lg p-1 cursor-pointer"
                />
              </div>
              {selectedFile && (
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  <span>
                    {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </span>
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief instructions or topics covered in this file..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600 text-slate-900"
            />
          </div>

          {/* Course / Education Level Checkboxes */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              1. Select Course / Class Level *
            </label>
            <div className="flex flex-wrap gap-3">
              {EDUCATION_LEVELS.map((level) => {
                const checked = selectedLevels.includes(level);
                return (
                  <label
                    key={level}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                      checked
                        ? "bg-purple-50 border-purple-400 text-purple-900"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleLevel(level)}
                      className="rounded border-slate-300 text-purple-600 focus:ring-purple-600"
                    />
                    <span>{level}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Subject Checkboxes */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                2. Select Subjects to Share With *
              </label>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={selectAllVisibleSubjects}
                  className="text-purple-600 hover:text-purple-800 font-semibold"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={clearSubjects}
                  className="text-slate-500 hover:text-slate-700 font-semibold"
                >
                  Clear
                </button>
              </div>
            </div>

            {visibleSubjects.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Select at least one course level above to view subjects.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleSubjects.map((sub) => {
                  const checked = selectedSubjectIds.includes(sub.id);
                  const count = getStudentCountForSubject(sub);
                  return (
                    <label
                      key={sub.id}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition ${
                        checked
                          ? "bg-blue-50 border-blue-400 text-blue-950"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubject(sub.id)}
                        className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 truncate">{sub.name}</div>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between mt-0.5">
                          <span className="font-mono text-purple-700">{sub.code}</span>
                          <span>{count} student(s)</span>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-purple-600" />
              <span>
                Will reach <strong className="text-slate-900">{totalReachStudents}</strong> active
                student(s) in the checked subject(s).
              </span>
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-sm transition disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? "Uploading..." : "Share File with Selected Students"}</span>
            </button>
          </div>
        </form>

        {/* Shared Files List */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-bold text-slate-900">Previously Shared Files</h2>
            </div>
            <span className="text-xs text-slate-500 font-medium">{files.length} file(s)</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading shared files...</div>
          ) : files.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No files shared yet. Use the form above to upload notes.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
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
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {file.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {file.education_levels.map((lvl) => (
                          <span
                            key={lvl}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700"
                          >
                            {lvl}
                          </span>
                        ))}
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

                  <div className="flex items-center gap-2 shrink-0">
                    <FileActionButtons
                      file={file}
                      downloaded={isDownloaded(file.id)}
                      onPreview={setPreviewFile}
                      onDownload={(f) => triggerFileDownload(f, markDownloaded)}
                    />
                    <button
                      type="button"
                      onClick={() => handleDelete(file)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition"
                      title="Delete shared file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
