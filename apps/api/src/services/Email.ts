import { Context, Effect, Layer, Option, Redacted, Schema } from "effect";
import { Resend } from "resend";
import { Env } from "../Env.ts";

export class EmailError extends Schema.TaggedError<EmailError>()("EmailError", {
  message: Schema.String,
}) {}

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html?: string;
}

export class Email extends Context.Service<
  Email,
  { readonly send: (message: EmailMessage) => Effect.Effect<void, EmailError> }
>()("practice-roll/Email") {
  static readonly layer = Layer.effect(
    Email,
    Effect.gen(function* () {
      const env = yield* Env;
      if (Option.isNone(env.resendApiKey)) {
        yield* Effect.logWarning("RESEND_API_KEY is not set; emails are logged instead of sent");
        return Email.of({
          send: Effect.fn("Email.send")(function* (message) {
            yield* Effect.logInfo("email (not sent)", {
              to: message.to,
              subject: message.subject,
              text: message.text,
            });
          }),
        });
      }
      const resend = new Resend(Redacted.value(env.resendApiKey.value));
      return Email.of({
        send: Effect.fn("Email.send")(function* (message) {
          const { error } = yield* Effect.promise(() =>
            resend.emails.send({
              from: env.emailFrom,
              to: message.to,
              subject: message.subject,
              text: message.text,
              ...(message.html ? { html: message.html } : {}),
            }),
          );
          if (error) return yield* new EmailError({ message: error.message });
        }),
      });
    }),
  );
}
