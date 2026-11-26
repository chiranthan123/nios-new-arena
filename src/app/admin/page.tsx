"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/context/AuthContext";
import { DataService } from "@/lib/data-service";
import { DashboardStats } from "@/lib/types/database";
import { formatDate, formatTime } from "@/lib/utils";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  CalendarDays,
  Percent,
  PlusCircle,
  Activity,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";

function formatActionText(action: string, entityType: string) {
  const norm = action.toLowerCase();
  if (norm.includes("class_created") || norm.includes("create")) return "scheduled a new class";
  if (norm.includes("attendance")) return "recorded class attendance";
  if (norm.includes("student")) return "admitted a student";
  if (norm.includes("teacher")) return "registered a teacher";
  return `updated ${entityType.toLowerCase()}`;
}

export default function AdminDashboardPage() {
  const { demoMode } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const data = await DataService.getAdminDashboardStats(demoMode);
      setStats(data);
      setLoading(false);
    }
    load();
  }, [demoMode]);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top welcome banner */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Dashboard
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Overview of student enrollment, faculty, classes, and attendance records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/students/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Enroll Student</span>
            </Link>
            <Link
              href="/admin/teachers/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Teacher</span>
            </Link>
          </div>
        </div>

        {/* 5 Core Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* Total Students */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Students
              </span>
              <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? "..." : stats?.totalStudents ?? 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Enrolled students</p>
          </div>

          {/* Active Students */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active Students
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-700">
              {loading ? "..." : stats?.activeStudents ?? 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Regularly attending</p>
          </div>

          {/* Total Teachers */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Teachers
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? "..." : stats?.totalTeachers ?? 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Active faculty</p>
          </div>

          {/* Total Classes Conducted */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Classes Held
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <CalendarDays className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? "..." : stats?.totalClasses ?? 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Conducted sessions</p>
          </div>

          {/* Overall Attendance Percentage */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Attendance Rate
              </span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Percent className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-purple-700">
              {loading ? "..." : `${stats?.overallAttendancePercentage ?? 0}%`}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Overall average</p>
          </div>
        </div>

        {/* 2-Column Section: Recent Students & Recent Classes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recently Registered Students */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Recent Students</h3>
                <p className="text-xs text-slate-500">Latest student admissions</p>
              </div>
              <Link
                href="/admin/students"
                className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {stats?.recentStudents && stats.recentStudents.length > 0 ? (
                stats.recentStudents.map((student) => (
                  <div key={student.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs border border-slate-200 shrink-0">
                        {student.full_name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-semibold text-xs text-slate-900">
                          {student.full_name}
                        </div>
                        <p className="text-[11px] text-slate-500">{student.education_level}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                        {student.admission_status}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatDate(student.admission_date)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  No student records available.
                </div>
              )}
            </div>
          </div>

          {/* Recently Created Classes */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Recent Classes</h3>
                <p className="text-xs text-slate-500">Conducted and scheduled sessions</p>
              </div>
              <Link
                href="/admin/classes"
                className="text-xs font-semibold text-purple-600 hover:text-purple-700 flex items-center gap-1"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {stats?.recentClasses && stats.recentClasses.length > 0 ? (
                stats.recentClasses.map((cls) => (
                  <div key={cls.id} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-xs text-slate-900">
                        {cls.subject?.name || "Subject Session"}
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        {cls.title || cls.topics_covered}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{formatDate(cls.class_date)}</span>
                        <span>•</span>
                        <span>{formatTime(cls.start_time)} - {formatTime(cls.end_time)}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0 ml-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${cls.attendance_status === "completed"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                      >
                        {cls.attendance_status === "completed" ? "Logged" : "Pending"}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">{cls.duration_minutes}m</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  No classes recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="mb-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-600" />
              Recent Activity
            </h3>
            <p className="text-xs text-slate-500">Live operational updates</p>
          </div>

          <div className="space-y-2.5">
            {stats?.recentActivities && stats.recentActivities.length > 0 ? (
              stats.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 font-bold text-[10px]">
                      {act.actor_name.charAt(0)}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">{act.actor_name}</span>{" "}
                      <span className="text-slate-600">
                        {formatActionText(act.action, act.entity_type)}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                    {formatDate(act.created_at)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-xs text-slate-400">No activity logged.</div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
