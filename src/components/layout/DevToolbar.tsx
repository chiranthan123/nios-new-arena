"use client";

import React, { useState } from "react";
import { useAuth, DEMO_USERS } from "@/context/AuthContext";
import { Wrench, X, ToggleLeft, ToggleRight, UserCheck, Shield, GraduationCap, Sparkles } from "lucide-react";

/**
 * DevToolbar:
 * Consolidates all prototyping/demo controls (role switching, demo mode toggle)
 * into a single discreet floating widget.
 * To remove completely before production launch:
 * Set NEXT_PUBLIC_SHOW_DEV_TOOLS="false" in .env.local or remove <DevToolbar /> from AppShell/LoginPage.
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
        <div className="bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 w-80 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
                <Wrench className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-200">Developer & Demo Tools</div>
                <div className="text-[10px] text-slate-400">Prototype controls & fast switch</div>
              </div>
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
              Quick Sign In / Persona:
            </span>
            <div className="space-y-1.5">
              {/* Admin */}
              <button
                onClick={() => switchDemoRole(DEMO_USERS[0])}
                className={`w-full p-2 rounded-xl text-left text-xs transition flex items-center justify-between border ${
                  currentRole === "admin"
                    ? "bg-purple-600/20 border-purple-500/50 text-purple-200 font-semibold"
                    : "bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-purple-600 text-white text-[11px] font-bold flex items-center justify-center">
                    A
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200">System Administrator</div>
                    <div className="text-[10px] text-slate-400">admin@literatrack.demo</div>
                  </div>
                </div>
                <span className="text-[10px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded font-mono">
                  Admin
                </span>
              </button>

              {/* Teacher */}
              <button
                onClick={() => switchDemoRole(DEMO_USERS[1])}
                className={`w-full p-2 rounded-xl text-left text-xs transition flex items-center justify-between border ${
                  currentRole === "teacher"
                    ? "bg-blue-600/20 border-blue-500/50 text-blue-200 font-semibold"
                    : "bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center">
                    T
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200">Dr. Rajesh Sharma</div>
                    <div className="text-[10px] text-slate-400">Teacher (Math & Science)</div>
                  </div>
                </div>
                <span className="text-[10px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded font-mono">
                  Teacher
                </span>
              </button>

              {/* Student */}
              <button
                onClick={() => switchDemoRole(DEMO_USERS[3])}
                className={`w-full p-2 rounded-xl text-left text-xs transition flex items-center justify-between border ${
                  currentRole === "student"
                    ? "bg-emerald-600/20 border-emerald-500/50 text-emerald-200 font-semibold"
                    : "bg-slate-800/80 border-slate-700/60 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center">
                    S
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200">Aarav Patel</div>
                    <div className="text-[10px] text-slate-400">Class 10 Student</div>
                  </div>
                </div>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                  Student
                </span>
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
            Kill switch: <code className="text-slate-400">NEXT_PUBLIC_SHOW_DEV_TOOLS=false</code>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="bg-slate-900/90 hover:bg-slate-900 text-slate-200 hover:text-white px-3.5 py-2 rounded-full shadow-xl border border-slate-700/80 text-xs font-medium flex items-center gap-2 backdrop-blur-md transition hover:scale-105 active:scale-95"
          title="Open Prototype / Demo Controls"
        >
          <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
          <Wrench className="w-3.5 h-3.5 text-purple-400" />
          <span>Demo Controls</span>
        </button>
      )}
    </div>
  );
}
