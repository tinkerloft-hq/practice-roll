import { OpenRouterClient, OpenRouterLanguageModel } from "@effect/ai-openrouter";
import { Config, Context, Effect, Layer, Option } from "effect";
import { LanguageModel } from "effect/ai";
import { FetchHttpClient } from "effect/http";
import { AiFailed, AiUnavailable } from "@practice-roll/domain";
import { Env } from "../Env.ts";

export class Ai extends Context.Service<
  Ai,
  { readonly complete: (prompt: string) => Effect.Effect<string, AiUnavailable | AiFailed> }
>()("practice-roll/Ai") {
  static readonly layer = Layer.effect(
    Ai,
    Effect.gen(function* () {
      const env = yield* Env;
      if (Option.isNone(env.openRouterApiKey)) {
        return Ai.of({ complete: () => new AiUnavailable() });
      }
      const model = yield* Config.String("AI_MODEL").pipe(Config.withDefault("openrouter/auto"));
      const languageModel = yield* Layer.build(
        OpenRouterLanguageModel.layer({ model }).pipe(
          Layer.provide(OpenRouterClient.layer({ apiKey: env.openRouterApiKey.value })),
          Layer.provide(FetchHttpClient.layer),
        ),
      );
      return Ai.of({
        complete: Effect.fn("Ai.complete")(function* (prompt) {
          const response = yield* LanguageModel.generateText({ prompt }).pipe(
            Effect.provideContext(languageModel),
            Effect.mapError((error) => new AiFailed({ message: error.message })),
          );
          return response.text;
        }),
      });
    }),
  );
}
