import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { clearThumbMemoryCache } from '../components/VideoThumbnail';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile } from '../lib/firestoreSync';
import {
  clearSeenNotificationIds,
  unsubscribeDeviceFromWebPush,
} from '../utils/notifications';
import { clearUserCloudCaches } from '../utils/storage';
import { purgeGroupVideoCaches } from '../utils/videoDb';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  authError: string | null;
  signingIn: boolean;
  isWebViewBrowser: boolean;
  isEmbeddedIframe: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function detectEmbeddedWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // Detect Android WebView / common in-app browsers that break Google OAuth popups
  return /; wv\)|\bWebView\b|Telegram|Instagram|FBAN|FBAV|TikTok|BytedanceWebview|VKAndroidApp/i.test(
    ua,
  );
}

function detectIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function formatAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code;
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `Домен ${host || 'сайта'} не добавлен в Firebase (Authentication → Settings → Authorized domains).`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Нет соединения с сервером входа Google. Проверьте интернет или VPN.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Браузер заблокировал окно входа. Разрешите всплывающие окна или используйте кнопку «Войти через страницу Google».';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Окно входа закрылось до завершения. На телефонах Redmi/Xiaomi нажмите «Войти через страницу Google» или откройте сайт в браузере Chrome.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'Браузер ограничивает хранение данных входа (cookies/storage). Отключите режим инкогнито или откройте сайт в Google Chrome.';
  }
  if (code === 'auth/internal-error') {
    return 'Ошибка окна входа Google. На телефоне попробуйте кнопку «Войти через страницу Google» или откройте сайт в Chrome.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Вход через Google выключен в настройках Firebase Authentication.';
  }
  if (code) {
    return `Не удалось войти через Google (${code}). Попробуйте «Войти через страницу Google» или браузер Chrome.`;
  }
  return 'Не удалось войти через Google. Попробуйте ещё раз.';
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const isWebViewBrowser = useMemo(() => detectEmbeddedWebView(), []);
  const isEmbeddedIframe = useMemo(() => detectIframe(), []);

  useEffect(() => {
    let active = true;

    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(formatAuthErrorMessage(err));
    });

    let profileNeedsSync = false;
    let currentUser: User | null = null;

    const isOfflineFailure = (err: unknown): boolean => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      return (
        msg.includes('offline') ||
        msg.includes('unavailable') ||
        msg.includes('network') ||
        msg.includes('failed to fetch')
      );
    };

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      currentUser = nextUser;
      setUser(nextUser);
      setAuthError(null);

      if (nextUser) {
        // Immediately enable cached cloud reads while profile verification runs
        setProfileReady(true);
        try {
          await ensureUserProfile(nextUser);
          profileNeedsSync = false;
        } catch (err) {
          if (!active) return;
          if (isOfflineFailure(err)) {
            profileNeedsSync = true;
          } else {
            setAuthError('Не удалось подключить облачный профиль. Проверьте доступ.');
            setProfileReady(false);
          }
        }
      } else {
        profileNeedsSync = false;
        setProfileReady(false);
      }

      if (active) setAuthReady(true);
    });

    const handleOnline = () => {
      if (!active || !currentUser || !profileNeedsSync) return;
      ensureUserProfile(currentUser)
        .then(() => {
          profileNeedsSync = false;
          if (active) setProfileReady(true);
        })
        .catch(() => {
          // Will retry on next reconnect
        });
    };

    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const signInWithGoogleRedirect = async () => {
    setAuthError(null);
    if (isWebViewBrowser) {
      setAuthError(
        'Google блокирует вход внутри встроенного браузера (Telegram/VK/WebView). Нажмите «⋮» → «Открыть в Chrome».',
      );
      return;
    }
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (redirectErr) {
      setAuthError(formatAuthErrorMessage(redirectErr));
      setSigningIn(false);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    if (isWebViewBrowser) {
      setAuthError(
        'Google блокирует вход внутри встроенного браузера (Telegram/VK/WebView). Нажмите «⋮» → «Открыть в Chrome».',
      );
      return;
    }
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatAuthErrorMessage(redirectErr));
          return;
        }
      }
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    const currentUid = auth.currentUser?.uid;
    clearUserCloudCaches(currentUid);
    clearSeenNotificationIds(currentUid);
    clearThumbMemoryCache('group_');
    await unsubscribeDeviceFromWebPush().catch(() => {});
    await purgeGroupVideoCaches().catch(() => {});
    try {
      await signOut(auth);
    } catch {
      setAuthError('Не удалось выйти из аккаунта.');
    }
  };

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      profileReady,
      authError,
      signingIn,
      isWebViewBrowser,
      isEmbeddedIframe,
      signInWithGoogle,
      signInWithGoogleRedirect,
      signOutUser,
    }),
    [user, authReady, profileReady, authError, signingIn, isWebViewBrowser, isEmbeddedIframe],
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
