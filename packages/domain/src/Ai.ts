import { Schema } from "effect";

export const CompletionRequest = Schema.Struct({
  prompt: Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(4000)),
});
export type CompletionRequest = typeof CompletionRequest.Type;

export class Completion extends Schema.Class<Completion>("Completion")({
  text: Schema.String,
}) {}

export class AiUnavailable extends Schema.TaggedError<AiUnavailable>()(
  "AiUnavailable",
  {},
  { httpApiStatus: 503 },
) {}

export class AiFailed extends Schema.TaggedError<AiFailed>()(
  "AiFailed",
  { message: Schema.String },
  { httpApiStatus: 502 },
) {}
