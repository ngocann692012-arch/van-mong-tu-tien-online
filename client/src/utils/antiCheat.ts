// Client-side Anti-Cheat Integrity Shield ("Thiên Đạo Phán Quyết" v2 — Zero False Positives)
// - Signs WebSocket packets using an ephemeral server-issued salt inside a private closure.
// - Never triggers automatic bans; instead sends verified high-confidence review requests to Admin.
// - Waits 5s after boot before snapshotting runtime functions so browser extensions never false-trigger.

const _origWsSend = typeof WebSocket !== 'undefined' ? WebSocket.prototype.send : null;
const _origJsonStringify = JSON.stringify;
const _origDateNow = Date.now;
const _origPerfNow = typeof performance !== 'undefined' ? performance.now.bind(performance) : () => _origDateNow();

let _sessionSalt = '';
let _seq = 0;
let _isAdmin = false;
let _timer: number | null = null;
let _warmupTimer: number | null = null;
let _keyHandler: ((e: KeyboardEvent) => void) | null = null;
let _reportedKinds = new Set<string>();
let _postExtWsSend: typeof WebSocket.prototype.send | null = null;
let _postExtDateNow: typeof Date.now | null = null;
let _dockHits = 0;
let _skewHits = 0;
let _lastDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
let _lastDate = _origDateNow();
let _lastPerf = _origPerfNow();

/** Deterministic fast signature matching server-side acComputeSig() */
export function acComputeSig(salt: string, seq: number, msgType: string): string {
  const input = `${salt}|${seq}|${msgType}|vmt9`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  h1 ^= h1 >>> 16;
  h2 ^= h2 >>> 13;
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 12);
}

export function initAntiCheatSession(salt: string | undefined, isAdmin: boolean) {
  _sessionSalt = salt || '';
  _seq = 0;
  _isAdmin = isAdmin;
  _reportedKinds.clear();
  _dockHits = 0;
  _skewHits = 0;
  _lastDate = _origDateNow();
  _lastPerf = _origPerfNow();
  _lastDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
}

export function sendSignedWs(ws: WebSocket | null, payload: Record<string, unknown>): boolean {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  let out: Record<string, unknown> = payload;
  if (_sessionSalt && typeof payload.type === 'string') {
    _seq += 1;
    out = {
      ...payload,
      _sq: _seq,
      _sig: acComputeSig(_sessionSalt, _seq, payload.type),
    };
  }
  const raw = _origJsonStringify(out);
  if (_origWsSend) {
    _origWsSend.call(ws, raw);
  } else {
    ws.send(raw);
  }
  return true;
}

function isLikelyMobileOrSmallScreen(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
  if ((navigator.maxTouchPoints || 0) > 1 && window.innerWidth < 1100) return true;
  if (window.innerWidth < 860 || window.innerHeight < 500) return true;
  return false;
}

export function startAntiCheatMonitor(onViolation: (kind: string, detail: string) => void) {
  if (_timer !== null || typeof window === 'undefined') return;
  const emitOnce = (kind: string, detail: string) => {
    if (_isAdmin || _reportedKinds.has(kind)) return;
    _reportedKinds.add(kind);
    onViolation(kind, detail);
  };

  // Capture post-extension baseline 5 seconds after load so extensions (AdBlock, DarkReader, etc.) never false-trigger
  _warmupTimer = window.setTimeout(() => {
    if (typeof WebSocket !== 'undefined') _postExtWsSend = WebSocket.prototype.send;
    _postExtDateNow = Date.now;
  }, 5000);

  // Signal 1: Explicit DevTools Console keyboard shortcuts on desktop (sends Review Request to Admin, never auto-bans)
  if (!isLikelyMobileOrSmallScreen()) {
    _keyHandler = (e: KeyboardEvent) => {
      if (_isAdmin) return;
      const key = (e.key || '').toLowerCase();
      const isF12 = e.key === 'F12';
      const isInspect = (e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'i' || key === 'j' || key === 'c');
      if (isF12 || isInspect) {
        const combo = isF12 ? 'F12' : `${e.ctrlKey ? 'Ctrl' : 'Cmd'}+Shift+${key.toUpperCase()}`;
        emitOnce('devtools_shortcut', `Người chơi vừa nhấn phím mở DevTools/Console (${combo})`);
      }
    };
    window.addEventListener('keydown', _keyHandler, true);
  }

  _timer = window.setInterval(() => {
    if (_isAdmin || typeof document === 'undefined' || document.hidden) {
      _lastDate = _origDateNow();
      _lastPerf = _origPerfNow();
      _dockHits = 0;
      return;
    }

    // Signal 2: Mid-game WebSocket / Date.now hijacking (comparing against post-extension baseline)
    try {
      if (_postExtWsSend && typeof WebSocket !== 'undefined' && WebSocket.prototype.send !== _postExtWsSend) {
        emitOnce('console_script_inject', 'Phát hiện can thiệp ghi đè WebSocket.prototype.send khi đang chơi');
        return;
      }
      if (_postExtDateNow && Date.now !== _postExtDateNow) {
        emitOnce('console_script_inject', 'Phát hiện can thiệp ghi đè Date.now khi đang chơi');
        return;
      }
    } catch {
      // ignore sandbox errors
    }

    // Signal 3: Sustained Docked DevTools Panel (Desktop only, non-touch, zoom-safe, requires 3 consecutive ticks = 12s)
    if (!isLikelyMobileOrSmallScreen()) {
      const dpr = window.devicePixelRatio || 1;
      if (Math.abs(dpr - _lastDpr) > 0.05) {
        _lastDpr = dpr;
        _dockHits = 0;
      } else if (window.outerWidth > 0 && window.outerHeight > 0) {
        const wDiff = window.outerWidth - window.innerWidth;
        const hDiff = window.outerHeight - window.innerHeight;
        // Ignore browser sidebar/bookmarks (<240px) and fullscreen
        if ((wDiff > 260 && wDiff < 1100) || (hDiff > 260 && hDiff < 850)) {
          _dockHits += 1;
          if (_dockHits >= 3) {
            emitOnce('devtools_panel_open', `Khung DevTools khả nghi đang mở (ΔW=${Math.round(wDiff)}px, ΔH=${Math.round(hDiff)}px)`);
          }
        } else {
          _dockHits = 0;
        }
      }
    }

    // Signal 4: Sustained Clock Speedhack (Cheat Engine / time acceleration — 3 consecutive ticks while tab active)
    const nowD = _origDateNow();
    const nowP = _origPerfNow();
    const dDate = nowD - _lastDate;
    const dPerf = nowP - _lastPerf;
    _lastDate = nowD;
    _lastPerf = nowP;
    if (dDate > 1500 && dPerf > 1500 && Math.abs(dDate - dPerf) > 3500 && dDate < 20000 && dPerf < 20000) {
      _skewHits += 1;
      if (_skewHits >= 3) {
        emitOnce('clock_speedhack', `Lệch nhịp thời gian bất thường (dDate=${Math.round(dDate)}ms vs dPerf=${Math.round(dPerf)}ms)`);
      }
    } else {
      _skewHits = Math.max(0, _skewHits - 1);
    }
  }, 4000);
}

export function stopAntiCheatMonitor() {
  if (_timer !== null && typeof window !== 'undefined') {
    window.clearInterval(_timer);
    _timer = null;
  }
  if (_warmupTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(_warmupTimer);
    _warmupTimer = null;
  }
  if (_keyHandler && typeof window !== 'undefined') {
    window.removeEventListener('keydown', _keyHandler, true);
    _keyHandler = null;
  }
  _postExtWsSend = null;
  _postExtDateNow = null;
}
