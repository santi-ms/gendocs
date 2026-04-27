/**
 * Cookie names live in their own module so the Edge-runtime middleware can
 * import them without dragging in Node-only crypto/db modules.
 */
export const SESSION_COOKIE = "gendocs_session";
export const OAUTH_NONCE_COOKIE = "gendocs_oauth_nonce";
