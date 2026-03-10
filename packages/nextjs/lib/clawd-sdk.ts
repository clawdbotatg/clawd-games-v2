/**
 * ClawdGames SDK — Platform + Game sides
 */

// ============================================================
// PLATFORM SIDE — used by the ClawdGames Next.js shell
// ============================================================

type FinishCallback = (moves: object[]) => void;

/**
 * Initializes the platform-side SDK, sending the seed to the iframe
 * and listening for CLAWD_FINISH messages.
 */
export function initPlatformSDK(
  iframe: HTMLIFrameElement,
  gameUrl: string,
  seed: string,
  onFinish: FinishCallback,
): () => void {
  // Send seed to iframe once it's loaded
  const sendInit = () => {
    iframe.contentWindow?.postMessage({ type: "CLAWD_INIT", seed }, new URL(gameUrl).origin);
  };

  // If iframe is already loaded, send immediately. Otherwise wait.
  if (iframe.contentDocument?.readyState === "complete") {
    sendInit();
  } else {
    iframe.addEventListener("load", sendInit, { once: true });
  }

  // Listen for finish message from game
  const handler = (event: MessageEvent) => {
    // Verify origin
    try {
      const expectedOrigin = new URL(gameUrl).origin;
      if (event.origin !== expectedOrigin) return;
    } catch {
      return;
    }

    if (event.data?.type === "CLAWD_FINISH" && Array.isArray(event.data.moves)) {
      onFinish(event.data.moves);
    }
  };

  window.addEventListener("message", handler);

  // Return cleanup function
  return () => {
    window.removeEventListener("message", handler);
  };
}

// ============================================================
// GAME SIDE — what the game developer uses inside their iframe
// ============================================================

const PRODUCTION_ORIGIN = process.env.NEXT_PUBLIC_PRODUCTION_ORIGIN || "https://clawdgames.xyz";

let _moves: object[] = [];
let _startCb: ((seed: string) => void) | null = null;
let _listenerAttached = false;

function attachListener() {
  if (_listenerAttached || typeof window === "undefined") return;
  _listenerAttached = true;

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.data?.type === "CLAWD_INIT" && typeof event.data.seed === "string") {
      _moves = [];
      _startCb?.(event.data.seed);
    }
  });
}

export const ClawdSDK = {
  /**
   * Register a callback for when the platform sends a seed.
   * If in test mode, the callback fires immediately with a fake seed.
   */
  onStart: (cb: (seed: string) => void) => {
    _startCb = cb;
    attachListener();

    // In test mode, show banner and auto-start with fake seed
    if (ClawdSDK.isTestMode() && typeof window !== "undefined") {
      _showTestBanner();
      // Give a small delay so the game has time to set up
      setTimeout(() => {
        const fakeSeed = "0x" + "ab".repeat(32);
        cb(fakeSeed);
      }, 500);
    }
  },

  /**
   * Record a move during gameplay.
   */
  recordMove: (move: object) => {
    _moves.push(move);
  },

  /**
   * Finish the game — sends all recorded moves back to the platform.
   */
  finish: () => {
    if (typeof window === "undefined") return;

    if (ClawdSDK.isTestMode()) {
      console.log("[ClawdSDK] TEST MODE finish. Moves:", _moves);
      return;
    }

    window.parent.postMessage({ type: "CLAWD_FINISH", moves: [..._moves] }, "*");
  },

  /**
   * True if not running inside the production platform.
   */
  isTestMode: (): boolean => {
    if (typeof window === "undefined") return true;
    try {
      // If we ARE the top window (not in an iframe), test mode
      if (window.parent === window) return true;
      // Otherwise check parent origin — but we can't read cross-origin parent location
      // So we check if document.referrer matches production
      if (!document.referrer) return true;
      const referrerOrigin = new URL(document.referrer).origin;
      return referrerOrigin !== PRODUCTION_ORIGIN;
    } catch {
      return true;
    }
  },
};

function _showTestBanner() {
  if (typeof document === "undefined") return;
  const banner = document.createElement("div");
  banner.id = "clawd-test-banner";
  banner.textContent = "🧪 TEST MODE — fake tokens";
  Object.assign(banner.style, {
    position: "fixed",
    top: "0",
    left: "0",
    right: "0",
    zIndex: "99999",
    background: "#f59e0b",
    color: "#000",
    textAlign: "center",
    padding: "6px 0",
    fontWeight: "bold",
    fontSize: "14px",
    fontFamily: "system-ui, sans-serif",
  });
  document.body.appendChild(banner);
}
