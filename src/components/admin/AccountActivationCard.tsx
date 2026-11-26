"use client";

import React, { useState } from "react";
import { DataService } from "@/lib/data-service";
import { KeyRound, Copy, Check, RotateCcw } from "lucide-react";

interface AccountActivationCardProps {
  type: "student" | "teacher";
  recordId: string;
  uniqueCode: string;
  email: string;
  phone?: string | null;
  isActivated: boolean;
  onResetComplete?: () => void;
}

export function AccountActivationCard({
  type,
  recordId,
  uniqueCode,
  email,
  phone,
  isActivated,
  onResetComplete,
}: AccountActivationCardProps) {
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleCopy = () => {
    const text = `LiteraTrack Portal Activation\nID: ${uniqueCode}\nEmail: ${email}${phone ? `\nPhone: ${phone}` : ""}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = async () => {
    setResetting(true);
    await DataService.resetAccountActivation(type, recordId);
    setResetting(false);
    onResetComplete?.();
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
          <KeyRound className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Portal Access</h3>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                isActivated
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {isActivated ? "Activated" : "Pending Activation"}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            ID <span className="font-mono font-semibold text-slate-700">{uniqueCode}</span> •{" "}
            <span>{email}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-700">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Credentials</span>
            </>
          )}
        </button>

        {isActivated && (
          <button
            type="button"
            disabled={resetting}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetting ? "Resetting..." : "Reset Activation"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
