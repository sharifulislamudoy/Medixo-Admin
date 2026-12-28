"use client";
// "Install app": puts Medixo Admin on the home screen (or the computer) like a normal app.
// Shown only while the app is not installed:
//   Chrome, Edge, Samsung (phone and computer): the browser offers its install window only when it is not installed.
//   Android before that offer arrives: the browser is asked whether the app is installed (related_applications in manifest.json).
//   iPhone: Safari cannot tell a page that the app is installed, so the button is hidden only inside the app itself.
import { createContext, useContext, useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Win = Window & { __installPrompt?: PromptEvent | null };
type Nav = Navigator & { standalone?: boolean; getInstalledRelatedApps?: () => Promise<unknown[]> };
type Steps = "ios" | "android";
type Install = { canInstall: boolean; install: () => void };

const Ctx = createContext<Install>({ canInstall: false, install: () => {} });
export const useInstall = () => useContext(Ctx);

// The browser sends its offer once per page load, on a slow phone before React has started: keep it for later.
const KEEP_PROMPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e})`;

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  // true until checked, so the button never flashes inside the installed app
  const [installed, setInstalled] = useState(true);
  // how to install by hand, for browsers without an install window
  const [manual, setManual] = useState<Steps | null>(null);
  const [steps, setSteps] = useState<Steps | null>(null);

  useEffect(() => {
    // Chrome shows its install window only for a site with a service worker
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const win = window as Win;
    const nav = navigator as Nav;
    const app = window.matchMedia("(display-mode: standalone)");
    let active = true;

    setInstalled(app.matches || nav.standalone === true);
    // an iPad calls itself a Mac, but a Mac has no touch screen
    if (/iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)) setManual("ios");
    else if (/Android/.test(nav.userAgent)) {
      if (nav.getInstalledRelatedApps)
        nav
          .getInstalledRelatedApps()
          .then((apps) => active && setManual(apps.length ? null : "android"))
          .catch(() => {});
      else setManual("android");
    }

    const offered = (e: Event) => {
      e.preventDefault();
      win.__installPrompt = e as PromptEvent;
      setPrompt(e as PromptEvent);
    };
    const done = () => {
      win.__installPrompt = null;
      setPrompt(null);
      setInstalled(true);
    };
    const opened = (e: MediaQueryListEvent) => e.matches && done();
    if (win.__installPrompt) setPrompt(win.__installPrompt);
    window.addEventListener("beforeinstallprompt", offered);
    window.addEventListener("appinstalled", done);
    app.addEventListener("change", opened);
    return () => {
      active = false;
      window.removeEventListener("beforeinstallprompt", offered);
      window.removeEventListener("appinstalled", done);
      app.removeEventListener("change", opened);
    };
  }, []);

  const install = async () => {
    if (!prompt) return setSteps(manual);
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") {
      (window as Win).__installPrompt = null;
      setPrompt(null);
      setInstalled(true);
    }
    // said no: the browser sends a new offer, which replaces this one
  };

  return (
    <Ctx.Provider value={{ canInstall: !installed && (!!prompt || !!manual), install }}>
      <script dangerouslySetInnerHTML={{ __html: KEEP_PROMPT }} />
      {children}
      {steps && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => setSteps(null)}>
          <div role="dialog" aria-label="Install Medixo Admin" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800">Install Medixo Admin</h3>
              <button type="button" onClick={() => setSteps(null)} className="rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-slate-700">
              {steps === "ios" ? (
                <>
                  <li>
                    Tap the <b>Share</b> button of your browser
                  </li>
                  <li>
                    Scroll down and tap <b>Add to Home Screen</b>
                  </li>
                  <li>
                    Tap <b>Add</b>
                  </li>
                </>
              ) : (
                <>
                  <li>Open the menu of your browser (three dots or lines)</li>
                  <li>
                    Tap <b>Install app</b> or <b>Add to Home screen</b>
                  </li>
                  <li>
                    Tap <b>Install</b> or <b>Add</b>
                  </li>
                </>
              )}
            </ol>
            <button type="button" onClick={() => setSteps(null)} className="mt-5 w-full rounded-xl bg-[#0F9D8F] py-2.5 font-semibold text-white">
              Got it
            </button>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Card for the sign-in page */
export function InstallCard() {
  const { canInstall, install } = useInstall();
  if (!canInstall) return null;
  return (
    <button type="button" onClick={install} className="mt-4 flex w-full items-center gap-3 rounded-xl border border-[#0F9D8F]/30 bg-[#0F9D8F]/5 p-3 text-left">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0F9D8F] text-white">
        <Download size={20} />
      </span>
      <span className="text-sm text-slate-700">
        <b className="block text-slate-900">Install the Medixo Admin app</b>
        Open it from your home screen or desktop, like a normal app.
      </span>
    </button>
  );
}

/** Small button for the top bar */
export function InstallButton() {
  const { canInstall, install } = useInstall();
  if (!canInstall) return null;
  return (
    <button type="button" onClick={install} className="flex items-center gap-1.5 rounded-lg bg-[#0F9D8F] px-3 py-1.5 font-semibold text-white">
      <Download size={16} /> Install app
    </button>
  );
}
