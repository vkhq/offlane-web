import { z } from 'zod';
import data from '@/content/shots.json';

// content/shots.json: the screenshots there are, by feature or picture id.
// Each picture is public/shots/<id>.<hash>.webp, with a hash in its name so
// that a new picture never comes from a browser's old copy. Its size is
// given in points, the size it is shown at; the file itself has twice as
// many pixels each way, for Retina screens.

const shotSchema = z.object({
  /** The file's name in public/shots, such as compress-video.3f2a1c.webp. */
  file: z.string().regex(/^[\w.:-]+\.webp$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** The app version it was taken on. */
  app: z.string(),
});

export const shotsFileSchema = z.record(z.string().min(1), shotSchema);

export type Shot = z.infer<typeof shotSchema>;
export type ShotsFile = z.infer<typeof shotsFileSchema>;

/** Reads a shots file, throwing with what is wrong if it isn't valid. */
export function readShots(value: unknown): ShotsFile {
  return shotsFileSchema.parse(value);
}

const file = readShots(data);

/** One screenshot by its id, if there is one. */
export function getShot(id: string): Shot | undefined {
  return Object.hasOwn(file, id) ? file[id] : undefined;
}

/** The address a screenshot is served at. */
export function shotUrl(shot: Pick<Shot, 'file'>): string {
  return `/shots/${shot.file}`;
}
