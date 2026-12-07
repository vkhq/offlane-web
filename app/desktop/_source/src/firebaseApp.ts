import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';

export { REGION } from '../../functions/src/region.ts';

/** Where Firebase Hosting, and its emulator, serve the project's own web config. */
export const CONFIG_PATH = '/__/firebase/init.json';

/**
 * Starts Firebase with the config of whichever project is serving the page.
 * The pages hold no config of their own, so one build runs unchanged on
 * staging and on prod and can never point at the wrong project.
 */
export async function loadFirebaseApp(fetchConfig: typeof fetch = fetch): Promise<FirebaseApp> {
  const response = await fetchConfig(CONFIG_PATH, { credentials: 'omit' });
  if (!response.ok) throw new Error('The page could not load its settings.');
  const config = (await response.json()) as FirebaseOptions;
  return initializeApp(config);
}
