import { Schema } from "effect";

export const UploadRequest = Schema.Struct({
  contentType: Schema.String.check(Schema.isPattern(/^[\w.+-]+\/[\w.+-]+$/)),
});
export type UploadRequest = typeof UploadRequest.Type;

export class UploadTicket extends Schema.Class<UploadTicket>("UploadTicket")({
  key: Schema.String,
  uploadUrl: Schema.String,
}) {}

export class StorageUnavailable extends Schema.TaggedError<StorageUnavailable>()(
  "StorageUnavailable",
  {},
  { httpApiStatus: 503 },
) {}
