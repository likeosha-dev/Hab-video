import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// CRITICAL: pass explicit firestoreDatabaseId rather than relying on "(default)"
// Enable persistent IndexedDB cache so videos & statuses remain available offline.
let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      // Automatically falls back to HTTP long-polling when WebChannel streaming
      // is blocked or unstable (mobile networks, VPNs, proxies, embedded iframes).
      experimentalAutoDetectLongPolling: true,
    },
    firebaseConfig.firestoreDatabaseId,
  );
} catch {
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreDb;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const attempt = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };

  try {
    await attempt();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    // Reaching Firestore and getting permission-denied confirms backend connectivity.
    if (code === 'permission-denied') return;

    if (
      (error instanceof Error && error.message.includes('the client is offline')) ||
      code === 'unavailable'
    ) {
      // Retry once after allowing auto-detected long-polling to establish.
      await new Promise((resolve) => setTimeout(resolve, 1500));
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      try {
        await attempt();
      } catch (retryError) {
        const retryCode =
          typeof retryError === 'object' && retryError !== null && 'code' in retryError
            ? String((retryError as { code?: unknown }).code)
            : '';
        if (retryCode === 'permission-denied') return;
        console.warn(
          'Cloud Firestore backend is temporarily unreachable; continuing with offline cache.',
        );
      }
    }
  }
}

void testConnection();
