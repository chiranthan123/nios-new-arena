"use client";

import React from "react";
import { useAuth } from "@/context/AuthContext";
import { Menu, LogOut } from "lucide-react";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { currentRole, profile, signOut } = useAuth();

  const roleLabel =
    currentRole === "admin"
      ? "Administrator"
      : currentRole === "teacher"
      ? "Teacher"
      : "Student";

  const roleBadgeColor =
    currentRole === "admin"
      ? "bg-purple-50 text-purple-700 border-purple-200"
      : currentRole === "teacher"
      ? "bg-blue-50 text-blue-700 border-blue-200"
      : "bg-emerald-50 text-emerald-700 border-emerald-200";

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center transition"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="text-base font-bold text-slate-900 tracking-tight truncate">
          LiteraTrack
        </h1>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Install App Button (Windows & Android) */}
        <InstallAppButton variant="header" />

        {/* User Identity */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
            {profile?.full_name ? profile.full_name.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="hidden sm:block text-left">
            <div className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[140px]">
              {profile?.full_name || "User"}
            </div>
            <span
              className={`inline-block text-[10px] font-medium px-1.5 py-0.2 rounded border ${roleBadgeColor}`}
            >
              {roleLabel}
            </span>
          </div>
        </div>

        {/* Clean Sign Out */}
        <button
          onClick={() => signOut()}
          className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-2 rounded-lg transition"
          title="Sign Out"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
