"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { DevToolbar } from "@/components/layout/DevToolbar";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import {
  GraduationCap,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle,
  KeyRound,
  ArrowLeft,
  Info,
  Hash,
} from "lucide-react";

export default function LoginPage() {
  const { signIn, signUp, activateWithId, requestPasswordReset } = useAuth();

  const [mode, setMode] = useState<"login" | "activate" | "forgot">("login");
  const [uniqueId, setUniqueId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isAdminActivation, setIsAdminActivation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const res = await signIn(email, password);
      if (!res.success) {
        setErrorMessage(res.error || "Invalid email or password. Please verify your credentials.");
      }
    } catch {
      setErrorMessage("Network error connecting to authentication service.");
    } finally {
      setLoading(false);
    }
  };

  const handleAccountActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isAdminActivation && !uniqueId.trim()) {
      setErrorMessage("Please enter your Student ID or Teacher ID.");
      return;
    }

    if (!email.trim()) {
      setErrorMessage(
        isAdminActivation
          ? "Please enter your email address."
          : "Please enter your registered email or phone number."
      );
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = isAdminActivation
        ? await signUp(email, password, "admin")
        : await activateWithId(uniqueId, email, password);

      if (res.success) {
        if (res.autoConfirmed) {
          setSuccessMessage("Account verified and activated! Redirecting to your portal...");
        } else {
          setSuccessMessage(
            "Account created! A verification email has been sent to your registered inbox. (Check Spam, or disable 'Confirm email' in Supabase Dashboard > Auth > Providers > Email for instant login)."
          );
        }
      } else {
        if (res.error?.toLowerCase().includes("already registered")) {
          setErrorMessage(
            "This account is already registered. Please sign in with your password, or use 'Forgot password' to reset it."
          );
        } else {
          setErrorMessage(res.error || "Failed to activate account.");
        }
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Error activating account.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email) {
      setErrorMessage("Please enter your registered email address.");
      return;
    }

    setLoading(true);

    try {
      const res = await requestPasswordReset(email);
      if (res.success) {
        setSuccessMessage(
          "If this email is registered in Supabase Auth, a password reset link has been dispatched. Please check your inbox and spam folder."
        );
      } else {
        setErrorMessage(res.error || "Failed to send reset link.");
      }
    } catch {
      setErrorMessage("Error requesting password recovery.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[350px] bg-purple-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-900/30 mb-3">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">LiteraTrack</h1>
          <p className="text-xs text-slate-400 mt-1">Academic progress & attendance portal</p>
        </div>

        {/* Auth Card */}
        <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          {/* Segmented Control Tabs (when not in forgot mode) */}
          {mode !== "forgot" ? (
            <div className="flex bg-slate-950/70 p-1 rounded-xl border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                  mode === "login"
                    ? "bg-purple-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("activate");
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                  mode === "activate"
                    ? "bg-purple-600 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Activate Account
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between mb-6 pb-2 border-b border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
              <span className="text-xs font-bold text-slate-300">Reset Password</span>
            </div>
          )}

          {/* Feedback Alerts */}
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span className="leading-relaxed">{successMessage}</span>
            </div>
          )}

          {/* Mode A: Sign In */}
          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@literatrack.demo"
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="text-[11px] text-purple-400 hover:text-purple-300 transition"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-semibold text-xs rounded-xl shadow-lg shadow-purple-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? "Signing in..." : "Sign In"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode("activate");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 transition"
                >
                  First time here? <span className="text-purple-400 font-semibold">Activate your account</span>
                </button>
              </div>
            </form>
          )}

          {/* Mode B: Activate Account */}
          {mode === "activate" && (
            <form onSubmit={handleAccountActivation} className="space-y-4">
              <div className="p-3 bg-purple-950/30 border border-purple-800/40 rounded-xl text-xs text-purple-200">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold flex items-center gap-1.5 text-purple-300">
                    <KeyRound className="w-3.5 h-3.5" />
                    First-Time Activation
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminActivation(!isAdminActivation);
                      setErrorMessage(null);
                    }}
                    className="text-[10px] text-purple-400 hover:text-purple-200 underline transition"
                  >
                    {isAdminActivation ? "Use Student / Teacher ID" : "Admin setup?"}
                  </button>
                </div>
                <p className="text-purple-300/80 text-[11px] leading-relaxed">
                  {isAdminActivation
                    ? "Enter your email and choose a password to register an administrator account."
                    : "Verify your identity using your assigned Unique ID and registered email or phone, then set your password."}
                </p>
              </div>

              {!isAdminActivation && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Student / Teacher ID
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Hash className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      required={!isAdminActivation}
                      value={uniqueId}
                      onChange={(e) => setUniqueId(e.target.value)}
                      placeholder="e.g. STU-2026-0001"
                      className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 uppercase transition"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {isAdminActivation ? "Email Address" : "Registered Email or Phone"}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type={isAdminActivation ? "email" : "text"}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      isAdminActivation
                        ? "admin@literatrack.demo"
                        : "name@example.com or +91 9876543210"
                    }
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Create Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat"
                      className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-semibold text-xs rounded-xl shadow-lg shadow-purple-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? "Verifying & activating..." : "Verify & Activate Account"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className="text-[11px] text-slate-400 hover:text-slate-200 transition"
                >
                  Already activated and forgot your password?{" "}
                  <span className="text-purple-400 font-semibold">Reset it here</span>
                </button>
              </div>
            </form>
          )}

          {/* Mode C: Forgot Password */}
          {mode === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="p-3 bg-indigo-950/30 border border-indigo-800/40 rounded-xl text-xs text-indigo-200">
                <p className="font-semibold mb-1 flex items-center gap-1.5 text-indigo-300">
                  <Info className="w-3.5 h-3.5" />
                  Password Recovery
                </p>
                <p className="text-indigo-300/80 text-[11px] leading-relaxed">
                  Enter your registered email to receive a password reset link. If you don&apos;t have access to email, ask your Administrator to reset your activation access.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your Registered Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@literatrack.demo"
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-slate-100 placeholder-slate-500 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-semibold text-xs rounded-xl shadow-lg shadow-purple-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? "Sending link..." : "Send Reset Link"}
                <Mail className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>

        {/* Security footnote */}
        <div className="mt-6 flex flex-col items-center gap-3">
          <InstallAppButton variant="login" />
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Protected with role-based access control
          </p>
        </div>
      </div>

      {/* Discreet Prototype & Dev Controls */}
      <DevToolbar />
    </div>
  );
}
