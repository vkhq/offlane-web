import { z } from 'zod';
import data from '@/content/features.json';
import { FEATURE_ID } from './frontmatter';

// content/features.json: every feature of the app that a page can cover, made
// by a script from the core's release. It is read through this file only, so
// that a file the script got wrong fails loudly here, once, rather than
// somewhere in a page.

export const FEATURE_KINDS = ['tool', 'command', 'card', 'tweak', 'topic'] as const;
export type FeatureKind = (typeof FEATURE_KINDS)[number];

const optionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  kind: z.string().min(1),
  value: z.unknown().optional(),
  choices: z.array(z.string()).optional(),
});

const featureSchema = z
  .object({
    id: z.string().regex(FEATURE_ID),
    kind: z.enum(FEATURE_KINDS),
    group: z.string().optional(),
    name: z.string().min(1),
    description: z.string().optional(),
    needs: z.array(z.string()).optional(),
    options: z.array(optionSchema).optional(),
    hash: z.string().min(1),
  })
  // The id starts with the kind; one that says otherwise was made wrongly.
  .refine((feature) => feature.id.startsWith(`${feature.kind}:`), {
    message: "the id doesn't start with the feature's kind",
  });

export const featuresFileSchema = z
  .object({
    v: z.literal(1),
    // The core's and the app's versions it was made from; empty until the
    // script has first been run.
    core: z.string(),
    app: z.string(),
    features: z.array(featureSchema),
  })
  .refine((file) => new Set(file.features.map(({ id }) => id)).size === file.features.length, {
    message: 'a feature id is listed twice',
  });

export type FeatureOption = z.infer<typeof optionSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type FeaturesFile = z.infer<typeof featuresFileSchema>;

/** Reads a features file, throwing with what is wrong if it isn't valid. */
export function readFeatures(value: unknown): FeaturesFile {
  return featuresFileSchema.parse(value);
}

const file = readFeatures(data);
const byId = new Map(file.features.map((feature) => [feature.id, feature]));

/** Every feature, in the file's order. */
export function allFeatures(): readonly Feature[] {
  return file.features;
}

/** One feature by its id, such as `tool:compress-video`. */
export function getFeature(id: string): Feature | undefined {
  return byId.get(id);
}

/** The app version the file was made from, such as 1.9.0; empty if unknown. */
export function appVersion(): string {
  return file.app;
}
