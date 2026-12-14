import { getFeature, type Feature } from '../features';

// The checks the blocks make on the feature ids a page names. Each throws,
// so that a page naming a feature the app doesn't have stops the build with
// the id and what is wrong with it, rather than linking or pointing nowhere.

/** The feature with id `id`, or an error naming the block that asked. */
export function requireFeature(id: string, block: string, find = getFeature): Feature {
  const feature = find(id);
  if (!feature) {
    throw new Error(`<${block}> names ${JSON.stringify(id)}, which isn't in content/features.json.`);
  }
  return feature;
}

/**
 * The id a section about a feature is given, so that an address can lead
 * to it: `command:paste-plain` becomes `command-paste-plain`. /docs/go uses
 * this to add the section to the page's address.
 */
export function featureAnchor(id: string): string {
  return id.replace(/:/g, '-');
}

/** The kinds of feature that Offlane can be asked to run from a link. */
const OPENABLE = new Set(['tool', 'command']);

/**
 * The feature an "Open in Offlane" link runs: a tool or a command that is
 * in content/features.json. Anything else is an error.
 */
export function requireOpenable(id: string, find = getFeature): Feature {
  const kind = id.split(':')[0];
  if (!OPENABLE.has(kind)) {
    throw new Error(
      `<OpenInOffline> names ${JSON.stringify(id)}, but only a tool: or command: can be opened from a link.`,
    );
  }
  return requireFeature(id, 'OpenInOffline', find);
}

/** The start of every link that runs one of Offlane's items. */
const RUN = 'offlane://run/';

/**
 * The link that runs a feature in Offlane, written exactly as the app's
 * core writes it (deepLinkFor in shared/launcher/deepLink.ts): the id
 * escaped as a URL's part, but with its colon left as it is, so that
 * `tool:compress-video` reads as itself.
 */
export function deepLinkFor(id: string): string {
  return RUN + encodeURIComponent(id).replace(/%3A/g, ':');
}
