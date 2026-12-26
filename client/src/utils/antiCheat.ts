// Client-side Anti-Cheat Integrity Shield ("Thiên Đạo Phán Quyết")
// Captures native browser primitives at boot in a private closure (never exposed on window)
// and signs every WebSocket message with the server-issued ephemeral session salt.

const _origWsSend = typeof WebSocket !== 'undefined' ? WebSocket.prototype.send : null;
const _origJsonStringify = JSON.stringify;
const _origDateNow = Date.now;
const _origPerfNow = typeof performance !== 'undefined' ? performance.now.bind(performance) : () => _origDateNow();
const _origFnToString = Function.prototype.toString;

let _sessionSalt = '';
let _seq = 0;
let _isAdmin = false;
let _timer: number | null = null;
let _reportedKinds = new Set<string>();
let _consoleHits = 0;
let _skewHits = 0;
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
  _consoleHits = 0;
  _skewHits = 0;
  _lastDate = _origDateNow();
  _lastPerf = _origPerfNow();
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

export function startAntiCheatMonitor(onViolation: (kind: string, detail: string) => void) {
  if (_timer !== null || typeof window === 'undefined') return;
  const emitOnce = (kind: string, detail: string) => {
    if (_isAdmin || _reportedKinds.has(kind)) return;
    _reportedKinds.add(kind);
    onViolation(kind, detail);
  };

  _timer = window.setInterval(() => {
    if (_isAdmin || typeof document === 'undefined' || document.hidden) {
      _lastDate = _origDateNow();
      _lastPerf = _origPerfNow();
      return;
    }

    // 1. Prototype / Native Function Tamper Detection (catches console WS hooking & monkey-patching)
    try {
      if (_origWsSend && WebSocket.prototype.send !== _origWsSend) {
        emitOnce('console_prototype_tamper', 'WebSocket.prototype.send modified');
        return;
      }
      if (JSON.stringify !== _origJsonStringify) {
        emitOnce('console_prototype_tamper', 'JSON.stringify modified');
        return;
      }
      if (Date.now !== _origDateNow) {
        emitOnce('console_prototype_tamper', 'Date.now modified');
        return;
      }
      if (_origWsSend && !_origFnToString.call(WebSocket.prototype.send).includes('[native code]')) {
        emitOnce('console_prototype_tamper', 'WebSocket.prototype.send non-native');
        return;
      }
    } catch {
      // ignore sandbox errors
    }

    // 2. Active DevTools Console Inspection Trap (getter only triggers if Console is actively open & evaluating!)
    try {
      let triggered = false;
      const bait = /ac/;
      bait.toString = () => {
        triggered = true;
        return '';
      };
      // eslint-disable-next-line no-console
      console.debug('%c', bait);
      if (triggered) {
        _consoleHits += 1;
        if (_consoleHits >= 2) {
          emitOnce('devtools_console_open', 'Active DevTools Console detected across multiple ticks');
          return;
        }
      } else {
        _consoleHits = Math.max(0, _consoleHits - 1);
      }
    } catch {
      // ignore
    }

    // 3. Clock Speedhack Detection (Cheat Engine / performance.now skew while tab is visible)
    const nowD = _origDateNow();
    const nowP = _origPerfNow();
    const dDate = nowD - _lastDate;
    const dPerf = nowP - _lastPerf;
    _lastDate = nowD;
    _lastPerf = nowP;
    if (dDate > 1000 && dPerf > 1000 && Math.abs(dDate - dPerf) > 2600 && dDate < 15000 && dPerf < 15000) {
      _skewHits += 1;
      if (_skewHits >= 2) {
        emitOnce('clock_speedhack', `Clock drift dDate=${Math.round(dDate)}ms vs dPerf=${Math.round(dPerf)}ms`);
      }
    } else {
      _skewHits = Math.max(0, _skewHits - 1);
    }
  }, 3000);
}

export function stopAntiCheatMonitor() {
  if (_timer !== null && typeof window !== 'undefined') {
    window.clearInterval(_timer);
    _timer = null;
  }
}
