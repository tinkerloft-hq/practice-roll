import { Api, Completion, CurrentUser, UploadTicket } from "@practice-roll/domain";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { Ai } from "../services/Ai.ts";
import { Storage } from "../services/Storage.ts";

export const SystemHandlers = HttpApiBuilder.group(Api, "system", (handlers) =>
  handlers.handleAll({ health: () => Effect.void }),
);

export const MeHandlers = HttpApiBuilder.group(Api, "me", (handlers) =>
  handlers.handleAll({ get: () => CurrentUser }),
);

export const AiHandlers = HttpApiBuilder.group(
  Api,
  "ai",
  Effect.fn(function* (handlers) {
    const ai = yield* Ai;
    return handlers.handleAll({
      complete: ({ payload }) =>
        ai.complete(payload.prompt).pipe(Effect.map((text) => new Completion({ text }))),
    });
  }),
);

export const UploadsHandlers = HttpApiBuilder.group(
  Api,
  "uploads",
  Effect.fn(function* (handlers) {
    const storage = yield* Storage;
    return handlers.handleAll({
      create: Effect.fn("uploads.create")(function* ({ payload }) {
        const user = yield* CurrentUser;
        const key = `users/${user.id}/${crypto.randomUUID()}`;
        const uploadUrl = yield* storage.presignUpload(key, payload.contentType);
        return new UploadTicket({ key, uploadUrl });
      }),
    });
  }),
);
