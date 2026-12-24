import { schema } from "@practice-roll/db";
import { Api, CurrentUser, Note, NoteId, NoteNotFound } from "@practice-roll/domain";
import { and, desc, eq } from "drizzle-orm";
import { DateTime, Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { Database } from "../Database.ts";

const toNote = (row: typeof schema.note.$inferSelect) =>
  new Note({
    id: NoteId.make(row.id),
    body: row.body,
    createdAt: DateTime.fromDateUnsafe(row.createdAt),
  });

export const NotesHandlers = HttpApiBuilder.group(
  Api,
  "notes",
  Effect.fn(function* (handlers) {
    const db = yield* Database;

    return handlers.handleAll({
      list: Effect.fn("notes.list")(function* () {
        const user = yield* CurrentUser;
        const rows = yield* db.use((d) =>
          d
            .select()
            .from(schema.note)
            .where(eq(schema.note.userId, user.id))
            .orderBy(desc(schema.note.createdAt)),
        );
        return rows.map(toNote);
      }, Effect.orDie),

      create: Effect.fn("notes.create")(function* ({ payload }) {
        const user = yield* CurrentUser;
        const [row] = yield* db.use((d) =>
          d.insert(schema.note).values({ userId: user.id, body: payload.body }).returning(),
        );
        if (!row) return yield* Effect.die("insert returned no row");
        return toNote(row);
      }, Effect.orDie),

      remove: Effect.fn("notes.remove")(function* ({ params }) {
        const user = yield* CurrentUser;
        const deleted = yield* db
          .use((d) =>
            d
              .delete(schema.note)
              .where(and(eq(schema.note.id, params.id), eq(schema.note.userId, user.id)))
              .returning({ id: schema.note.id }),
          )
          .pipe(Effect.orDie);
        if (deleted.length === 0) return yield* new NoteNotFound({ id: params.id });
      }),
    });
  }),
);
