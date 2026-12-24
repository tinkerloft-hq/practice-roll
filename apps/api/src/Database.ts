import { createDatabase, type Database as Drizzle } from "@practice-roll/db";
import { Context, Effect, Layer, Redacted, Schema } from "effect";
import { Env } from "./Env.ts";

export class DatabaseError extends Schema.TaggedError<DatabaseError>()("DatabaseError", {
  cause: Schema.Defect(),
}) {}

export class Database extends Context.Service<
  Database,
  {
    readonly client: Drizzle;
    readonly use: <A>(f: (db: Drizzle) => Promise<A>) => Effect.Effect<A, DatabaseError>;
  }
>()("practice-roll/Database") {
  static readonly make = (client: Drizzle) =>
    Database.of({
      client,
      use: (f) =>
        Effect.tryPromise({
          try: () => f(client),
          catch: (cause) => new DatabaseError({ cause }),
        }).pipe(Effect.withSpan("Database.use")),
    });

  static readonly layer = Layer.effect(
    Database,
    Effect.gen(function* () {
      const env = yield* Env;
      const { db } = yield* Effect.acquireRelease(
        Effect.sync(() => createDatabase(Redacted.value(env.databaseUrl))),
        ({ close }) => Effect.promise(close),
      );
      return Database.make(db);
    }),
  );
}
