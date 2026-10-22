/**
 * Feature gate flags.
 *
 * NEXT_PUBLIC_FEATURE_AUTH_GATE — client-side UI gating (baked into bundle at build time).
 * FEATURE_AUTH_GATE            — server-only route protection (never exposed to client).
 *
 * Set both to "true" to enforce login / premium checks end-to-end.
 */
export const FEATURE_AUTH_GATE =
  process.env.NEXT_PUBLIC_FEATURE_AUTH_GATE === 'true';

/**
 * Server-only auth gate for API routes.
 * Uses FEATURE_AUTH_GATE (no NEXT_PUBLIC_) so it is never baked into the client bundle.
 */
export const SERVER_AUTH_GATE =
  process.env.FEATURE_AUTH_GATE === 'true';

/**
 * Which features require login (free tier).
 * Maps to the feature key used in PaywallModal / BottomToolbar.
 */
export const LOGIN_FEATURES = ['insight'] as const;

/**
 * Which features require premium (login = premium for now).
 */
export const PREMIUM_FEATURES = ['destiny', 'parallel', 'future'] as const;

export type FeatureKey = (typeof LOGIN_FEATURES)[number] | (typeof PREMIUM_FEATURES)[number];
