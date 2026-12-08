import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite';
import { EMULATORS } from '../config';
import type { Services } from '../services';

let database: Firestore | null = null;

/** The database the account page keeps a person's name in, started once. */
export function accountDatabase({ app, config }: Services): Firestore {
  if (database === null) {
    database = getFirestore(app);
    if (config.emulators) {
      connectFirestoreEmulator(database, EMULATORS.host, EMULATORS.firestore);
    }
  }
  return database;
}
