import { describe, expect, it } from "@effect/vitest";
import { Effect, Result, Schema } from "effect";
import { CreateNote } from "./Note.ts";

const decode = Schema.decodeUnknownEffect(CreateNote);

describe("CreateNote", () => {
  it.effect("trims the body", () =>
    Effect.gen(function* () {
      const note = yield* decode({ body: "  hello  " });
      expect(note.body).toBe("hello");
    }),
  );

  it.effect("rejects blank and oversized bodies", () =>
    Effect.gen(function* () {
      for (const body of ["   ", "x".repeat(2001)]) {
        const result = yield* Effect.result(decode({ body }));
        expect(Result.isFailure(result)).toBe(true);
      }
    }),
  );
});
