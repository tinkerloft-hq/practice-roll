import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api";
import { Authentication, SessionUser } from "./Auth.ts";
import { AiFailed, AiUnavailable, Completion, CompletionRequest } from "./Ai.ts";
import { CreateNote, Note, NoteId, NoteNotFound } from "./Note.ts";
import { StorageUnavailable, UploadRequest, UploadTicket } from "./Upload.ts";

export class SystemApi extends HttpApiGroup.make("system", { topLevel: true }).add(
  HttpApiEndpoint.get("health", "/health", { success: HttpApiSchema.NoContent }),
) {}

export class MeApi extends HttpApiGroup.make("me")
  .add(HttpApiEndpoint.get("get", "/", { success: SessionUser }))
  .middleware(Authentication)
  .prefix("/me") {}

export class NotesApi extends HttpApiGroup.make("notes")
  .add(
    HttpApiEndpoint.get("list", "/", { success: Schema.Array(Note) }),
    HttpApiEndpoint.post("create", "/", { payload: CreateNote, success: Note }),
    HttpApiEndpoint.delete("remove", "/:id", {
      params: { id: NoteId },
      success: HttpApiSchema.NoContent,
      error: NoteNotFound,
    }),
  )
  .middleware(Authentication)
  .prefix("/notes") {}

export class AiApi extends HttpApiGroup.make("ai")
  .add(
    HttpApiEndpoint.post("complete", "/complete", {
      payload: CompletionRequest,
      success: Completion,
      error: [AiUnavailable, AiFailed],
    }),
  )
  .middleware(Authentication)
  .prefix("/ai") {}

export class UploadsApi extends HttpApiGroup.make("uploads")
  .add(
    HttpApiEndpoint.post("create", "/", {
      payload: UploadRequest,
      success: UploadTicket,
      error: StorageUnavailable,
    }),
  )
  .middleware(Authentication)
  .prefix("/uploads") {}

export class Api extends HttpApi.make("practice-roll")
  .add(SystemApi)
  .add(MeApi)
  .add(NotesApi)
  .add(AiApi)
  .add(UploadsApi)
  .prefix("/v1")
  .annotateMerge(OpenApi.annotations({ title: "Practice Roll API" })) {}
