import { FirebaseApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';

// Web: the browser SDK persists the session in IndexedDB by default.
export const createAuth = (app: FirebaseApp): Auth => getAuth(app);
