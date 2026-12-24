import { Context, Schema } from "effect";
import { HttpApiMiddleware } from "effect/http-api";

export const UserId = Schema.String.pipe(Schema.brand("UserId"));
export type UserId = typeof UserId.Type;

export class SessionUser extends Schema.Class<SessionUser>("SessionUser")({
  id: UserId,
  email: Schema.String,
  name: Schema.String,
}) {}

export class CurrentUser extends Context.Service<CurrentUser, SessionUser>()(
  "practice-roll/CurrentUser",
) {}

export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  { message: Schema.String },
  { httpApiStatus: 401 },
) {}

// Better Auth reads the session from either the cookie (web) or the bearer
// token (mobile), so the middleware takes the raw request instead of
// declaring an HttpApiSecurity scheme.
export class Authentication extends HttpApiMiddleware.Service<
  Authentication,
  { provides: CurrentUser; requires: never }
>()("practice-roll/Authentication", {
  error: Unauthorized,
}) {}
