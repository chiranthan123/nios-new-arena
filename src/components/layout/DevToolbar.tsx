"use client";

import React, { useState } from "react";
import { useAuth, DEMO_USERS } from "@/context/AuthContext";
import { Wrench, X, ToggleLeft, ToggleRight, UserCheck } from "lucide-react";

/**
 * DevToolbar:
 * Consolidates all prototyping/demo controls (role switching, demo mode toggle)
 * into a single discreet floating widget.
 * To remove completely before production launch:
 * Set NEXT_PUBLIC_SHOW_DEV_TOOLS="false" in .env.local or remove <DevToolbar /> from AppShell.
 */
export function DevToolbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { demoMode, setDemoMode, currentRole, switchDemoRole } = useAuth();

  // Can be disabled via env var before launch
  const isEnabled = process.env.NEXT_PUBLIC_SHOW_DEV_TOOLS !== "false";
  if (!isEnabled) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {isOpen ? (
        <div className="bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 w-72 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Prototype Controls
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white p-1 rounded-md transition"
              aria-label="Close prototype controls"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Role Switcher */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-purple-400" />
              Switch User Persona:
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => switchDemoRole(DEMO_USERS[0])}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                  currentRole === "admin"
                    ? "bg-purple-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                Admin
              </button>
              <button
                onClick={() => switchDemoRole(DEMO_USERS[1])}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                  currentRole === "teacher"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                Teacher
              </button>
              <button
                onClick={() => switchDemoRole(DEMO_USERS[3])}
                className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                  currentRole === "student"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                Student
              </button>
            </div>
          </div>

          {/* Demo Data Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs font-medium text-slate-300">Sample Records:</span>
            <button
              onClick={() => setDemoMode(!demoMode)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                demoMode
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "bg-slate-800 text-slate-400 border border-slate-700"
              }`}
            >
              {demoMode ? (
                <>
                  <ToggleRight className="w-4 h-4 text-amber-400" />
                  <span>Demo ON</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-4 h-4" />
                  <span>Demo OFF</span>
                </>
              )}
            </button>
          </div>

          <div className="text-[10px] text-slate-500 text-center pt-1 border-t border-slate-800/60">
            Removable before launch via <code className="text-slate-400">NEXT_PUBLIC_SHOW_DEV_TOOLS</code>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-slate-900/90 hover:bg-slate-900 text-slate-300 hover:text-white px-3 py-2 rounded-full shadow-lg border border-slate-700/80 text-xs font-medium flex items-center gap-2 backdrop-blur-xs transition"
          title="Open Prototype / Demo Controls"
        >
          <Wrench className="w-3.5 h-3.5 text-purple-400" />
          <span>Demo Controls</span>
        </button>
      )}
    </div>
  );
}
