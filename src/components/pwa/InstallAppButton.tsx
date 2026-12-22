"use client";

import React, { useEffect, useState } from "react";
import { Download, Check, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface InstallAppButtonProps {
  variant?: "header" | "login";
}

export function InstallAppButton({ variant = "header" }: InstallAppButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari standalone property
      window.navigator.standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowHelp((prev) => !prev);
  };

  const buttonClasses =
    variant === "login"
      ? "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium shadow-md transition"
      : "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition shrink-0";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstallClick}
        className={buttonClasses}
        title="Install LiteraTrack to your desktop or app drawer"
      >
        {isInstalled ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>Installed</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span className={variant === "header" ? "hidden sm:inline" : ""}>Install App</span>
          </>
        )}
      </button>

      {showHelp && (
        <div
          className={`absolute ${
            variant === "login" ? "bottom-full mb-2 left-1/2 -translate-x-1/2" : "top-full mt-2 right-0"
          } w-64 bg-slate-900 text-slate-100 border border-slate-700 rounded-xl p-3 shadow-2xl z-50 text-[11px] leading-relaxed`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-bold text-white">Install LiteraTrack</span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-slate-400 hover:text-white"
              aria-label="Close install instructions"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-slate-300">
            <strong>Windows (Chrome/Edge):</strong> Click the install icon in the address bar or menu → <em>Install LiteraTrack</em>.
          </p>
          <p className="text-slate-300 mt-1.5">
            <strong>Android (Chrome):</strong> Tap the <strong>⋮</strong> menu → <em>Install app</em> / <em>Add to Home screen</em>.
          </p>
        </div>
      )}
    </div>
  );
}
