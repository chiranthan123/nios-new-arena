"use client";

import React from "react";
import { useAuth, DEMO_USERS } from "@/context/AuthContext";
import { Menu, UserCheck } from "lucide-react";

interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { currentRole, profile, switchDemoRole } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between shadow-2xs">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center transition"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-900 flex items-center gap-2 truncate">
            <span className="truncate">LiteraTrack</span>
            <span className="hidden md:inline-block text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
              NIOS Academic Portal
            </span>
          </div>
          <p className="text-[11px] text-slate-500 hidden sm:block truncate">
            NIOS Secondary & Senior Secondary Learning Suite
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Desktop Quick Role Switcher */}
        <div className="hidden md:flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200">
          <span className="text-xs font-medium text-slate-600">Role:</span>
          <div className="flex gap-1">
            <button
              onClick={() => switchDemoRole(DEMO_USERS[0])}
              className={`text-xs px-2.5 py-1 rounded font-medium transition ${
                currentRole === "admin"
                  ? "bg-purple-700 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              Admin
            </button>
            <button
              onClick={() => switchDemoRole(DEMO_USERS[1])}
              className={`text-xs px-2.5 py-1 rounded font-medium transition ${
                currentRole === "teacher"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              Teacher
            </button>
            <button
              onClick={() => switchDemoRole(DEMO_USERS[3])}
              className={`text-xs px-2.5 py-1 rounded font-medium transition ${
                currentRole === "student"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200"
              }`}
            >
              Student
            </button>
          </div>
        </div>

        {/* Mobile Compact Role Selector (< 768px) */}
        <div className="flex md:hidden items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
          <UserCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <select
            value={currentRole || "admin"}
            onChange={(e) => {
              const selected = DEMO_USERS.find((u) => u.role === e.target.value);
              if (selected) switchDemoRole(selected);
            }}
            aria-label="Switch User Role"
            className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
          >
            <option value="admin">Admin</option>
            <option value="teacher">Teacher</option>
            <option value="student">Student</option>
          </select>
        </div>

        {/* Profile Pill */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0">
            {profile?.full_name ? profile.full_name.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="hidden xl:block text-left max-w-[120px]">
            <div className="text-xs font-semibold text-slate-800 leading-tight truncate">
              {profile?.full_name || "User"}
            </div>
            <div className="text-[10px] text-slate-500 capitalize">{currentRole || "Logged in"}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
