import { Schema } from "effect";

export const NoteId = Schema.String.check(Schema.isUUID()).pipe(Schema.brand("NoteId"));
export type NoteId = typeof NoteId.Type;

export const NoteBody = Schema.Trim.check(Schema.isNonEmpty(), Schema.isMaxLength(2000));

export class Note extends Schema.Class<Note>("Note")({
  id: NoteId,
  body: Schema.String,
  createdAt: Schema.DateTimeUtcFromString,
}) {}

export const CreateNote = Schema.Struct({ body: NoteBody });
export type CreateNote = typeof CreateNote.Type;

export class NoteNotFound extends Schema.TaggedError<NoteNotFound>()(
  "NoteNotFound",
  { id: NoteId },
  { httpApiStatus: 404 },
) {}
