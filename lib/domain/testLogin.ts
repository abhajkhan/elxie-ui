/** Development server only (see .env.example): pages open without an account. The APIs still need a real login. */
export const testLoginEnabled = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ELXIE_TEST_LOGIN === "true";

/** Stands in for the parent's account ID on the client. The server never accepts it. */
export const TEST_PARENT_ID = "test-parent";
