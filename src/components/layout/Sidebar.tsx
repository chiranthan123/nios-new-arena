"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarDays,
  CheckCircle2,
  Database,
  Sliders,
  PlusCircle,
  FileText,
  FolderOpen,
  User,
  LogOut,
  X,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { currentRole, profile, signOut } = useAuth();

  const adminNav = [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Students", href: "/admin/students", icon: Users },
    { label: "Add Student", href: "/admin/students/new", icon: PlusCircle },
    { label: "Teachers", href: "/admin/teachers", icon: GraduationCap },
    { label: "Add Teacher", href: "/admin/teachers/new", icon: PlusCircle },
    { label: "Classes", href: "/admin/classes", icon: CalendarDays },
    { label: "Attendance", href: "/admin/attendance", icon: CheckCircle2 },
    { label: "Demo Data", href: "/admin/demo-data", icon: Sliders },
    { label: "Database", href: "/admin/database", icon: Database },
  ];

  const teacherNav = [
    { label: "Dashboard", href: "/teacher", icon: LayoutDashboard },
    { label: "Create Class", href: "/teacher/classes/new", icon: PlusCircle },
    { label: "My Classes", href: "/teacher/classes", icon: CalendarDays },
    { label: "Log Attendance", href: "/teacher/attendance/log", icon: CheckCircle2 },
    { label: "Attendance Hub", href: "/teacher/attendance", icon: FileText },
    { label: "Shared Notes", href: "/teacher/notes", icon: FolderOpen },
    { label: "My Students", href: "/teacher/students", icon: Users },
  ];

  const studentNav = [
    { label: "Dashboard", href: "/student", icon: LayoutDashboard },
    { label: "My Classes", href: "/student/classes", icon: CalendarDays },
    { label: "My Attendance", href: "/student/attendance", icon: CheckCircle2 },
    { label: "Notes & Files", href: "/student/notes", icon: FolderOpen },
    { label: "My Profile", href: "/student/profile", icon: User },
  ];

  let navItems = adminNav;
  let roleTitle = "Administrator";

  if (currentRole === "teacher") {
    navItems = teacherNav;
    roleTitle = "Teacher";
  } else if (currentRole === "student") {
    navItems = studentNav;
    roleTitle = "Student";
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Aside */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-slate-900 text-slate-200 flex flex-col border-r border-slate-800 transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white shadow-md font-bold text-sm">
              LT
            </div>
            <div className="font-bold text-white text-base tracking-tight">
              LiteraTrack
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current user info */}
        <div className="px-5 py-3.5 bg-slate-800/40 border-b border-slate-800">
          <p className="text-xs font-semibold text-slate-200 truncate">
            {profile?.full_name || "Signed In"}
          </p>
          <p className="text-[11px] text-slate-400 capitalize">{roleTitle}</p>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin" &&
                item.href !== "/teacher" &&
                item.href !== "/student" &&
                pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onClose()}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? "bg-purple-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout bottom button */}
        <div className="p-3 border-t border-slate-800">
          <button
            onClick={() => signOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
