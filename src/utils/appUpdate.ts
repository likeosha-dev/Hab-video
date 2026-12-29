import { registerSW } from 'virtual:pwa-register';

const LAST_BUILD_KEY = 'kadr_last_build_id_v1';
const LAST_SERVER_BUILD_KEY = 'kadr_last_server_build_id_v1';
const JUST_UPDATED_SESSION_KEY = 'kadr_just_updated_v1';
const VERSION_POLL_INTERVAL_MS = 15_000;
const VERSION_CHECK_MIN_GAP_MS = 4_000;

export interface AppUpdateState {
  updateAvailable: boolean;
  updating: boolean;
  justUpdated: boolean;
  dismissedUpdate: boolean;
}

type UpdateListener = (state: AppUpdateState) => void;

const listeners = new Set<UpdateListener>();

let initialized = false;
let swRegistration: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let refreshing = false;
let updatingRequested = false;
let devBaselineBuildId: string | null = null;
let pendingDetectedBuildId: string | null = null;
let lastDismissedBuildId: string | null = null;
let lastCheckAt = 0;

let state: AppUpdateState = {
  updateAvailable: false,
  updating: false,
  justUpdated: false,
  dismissedUpdate: false,
};

function safeLocalGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function safeSessionRemove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function emit(): void {
  const snapshot = { ...state };
  listeners.forEach((listener) => listener(snapshot));
}

function setState(patch: Partial<AppUpdateState>): void {
  state = { ...state, ...patch };
  emit();
}

function markUpdateAvailable(detectedId: string): void {
  const isNewerToken = detectedId !== pendingDetectedBuildId;
  pendingDetectedBuildId = detectedId;
  const shouldShow =
    !state.dismissedUpdate ||
    (isNewerToken && lastDismissedBuildId !== null && detectedId !== lastDismissedBuildId);

  setState({
    updateAvailable: true,
    dismissedUpdate: shouldShow ? false : state.dismissedUpdate,
  });
}

async function checkServerVersion(force = false): Promise<void> {
  if (typeof window === 'undefined' || state.updating) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const now = Date.now();
  if (!force && now - lastCheckAt < VERSION_CHECK_MIN_GAP_MS) return;
  lastCheckAt = now;

  if (swRegistration) {
    swRegistration.update().catch(() => {});
  }

  try {
    const res = await fetch(`/api/version?t=${now}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { buildId?: unknown };
    const remoteBuildId = typeof data.buildId === 'string' ? data.buildId.trim() : '';
    if (!remoteBuildId) return;

    if (import.meta.env.PROD) {
      safeLocalSet(LAST_SERVER_BUILD_KEY, remoteBuildId);
      const currentBuildId =
        typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__.trim() : '';
      if (currentBuildId && remoteBuildId !== currentBuildId) {
        markUpdateAvailable(remoteBuildId);
      }
    } else {
      if (!devBaselineBuildId) {
        const prevServerBuild = safeLocalGet(LAST_SERVER_BUILD_KEY);
        devBaselineBuildId = remoteBuildId;
        safeLocalSet(LAST_SERVER_BUILD_KEY, remoteBuildId);
        // If a new server/source build was already loaded compared to the user's previous visit,
        // notify them right away that the site has updated.
        if (prevServerBuild && prevServerBuild !== remoteBuildId && !state.justUpdated) {
          setState({ justUpdated: true });
        }
      } else if (remoteBuildId !== devBaselineBuildId) {
        markUpdateAvailable(remoteBuildId);
      }
    }
  } catch {
    // Ignore transient network errors during background version checks
  }
}

async function waitForInstallingWorker(
  registration: ServiceWorkerRegistration,
  timeoutMs = 3500,
): Promise<ServiceWorker | null> {
  if (registration.waiting) return registration.waiting;
  const installing = registration.installing;
  if (!installing) return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (worker: ServiceWorker | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      installing.removeEventListener('statechange', onStateChange);
      resolve(worker);
    };
    const onStateChange = () => {
      if (registration.waiting) {
        finish(registration.waiting);
      } else if (installing.state === 'installed') {
        finish(registration.waiting ?? installing);
      } else if (installing.state === 'redundant') {
        finish(null);
      }
    };
    const timer = window.setTimeout(() => {
      finish(registration.waiting);
    }, timeoutMs);
    installing.addEventListener('statechange', onStateChange);
  });
}

export function initAppUpdateMonitor(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const currentBuildId =
    typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__.trim() : '';
  const justUpdatedFromReload = safeSessionGet(JUST_UPDATED_SESSION_KEY) === '1';
  if (justUpdatedFromReload) {
    safeSessionRemove(JUST_UPDATED_SESSION_KEY);
  }

  let buildChangedBetweenSessions = false;
  if (import.meta.env.PROD && currentBuildId) {
    const prevBuildId = safeLocalGet(LAST_BUILD_KEY);
    if (prevBuildId && prevBuildId !== currentBuildId) {
      buildChangedBetweenSessions = true;
    }
    safeLocalSet(LAST_BUILD_KEY, currentBuildId);
  }

  if (justUpdatedFromReload || buildChangedBetweenSessions) {
    setState({ justUpdated: true });
  }

  if (import.meta.env.PROD) {
    const hadController =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if ((!hadController && !updatingRequested) || refreshing) return;
        refreshing = true;
        safeSessionSet(JUST_UPDATED_SESSION_KEY, '1');
        window.location.reload();
      });
    }

    updateSWFn = registerSW({
      immediate: true,
      onNeedRefresh() {
        markUpdateAvailable(`sw-${Date.now()}`);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        swRegistration = registration;
        if (registration.waiting) {
          markUpdateAvailable(`sw-waiting-${Date.now()}`);
        }
      },
    });
  }

  window.setTimeout(() => {
    void checkServerVersion(true);
  }, 1500);

  window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void checkServerVersion();
    }
  }, VERSION_POLL_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkServerVersion();
    }
  });
  window.addEventListener('focus', () => {
    void checkServerVersion();
  });
  window.addEventListener('online', () => {
    void checkServerVersion();
  });
}

export function getAppUpdateState(): AppUpdateState {
  return { ...state };
}

export function subscribeToAppUpdate(listener: UpdateListener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}

export async function applyAppUpdate(): Promise<void> {
  if (typeof window === 'undefined' || state.updating) return;
  updatingRequested = true;
  setState({ updating: true });
  safeSessionSet(JUST_UPDATED_SESSION_KEY, '1');

  if (import.meta.env.PROD && swRegistration) {
    try {
      await swRegistration.update();
    } catch {
      // Ignore update errors and proceed
    }

    const waitingWorker = await waitForInstallingWorker(swRegistration);
    if (waitingWorker) {
      window.setTimeout(() => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      }, 1800);
      try {
        if (updateSWFn) {
          await updateSWFn(true);
        } else {
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        }
        return;
      } catch {
        // Fallback to direct reload below
      }
    }
  }

  refreshing = true;
  window.location.reload();
}

export function dismissUpdateAvailable(): void {
  lastDismissedBuildId = pendingDetectedBuildId;
  setState({ dismissedUpdate: true });
}

export function dismissJustUpdated(): void {
  setState({ justUpdated: false });
}
