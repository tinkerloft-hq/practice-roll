import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";
import { createServer } from "node:http";
import { BetterAuth } from "./auth/BetterAuth.ts";
import { Database } from "./Database.ts";
import { Env } from "./Env.ts";
import { HttpLive } from "./Http.ts";
import { AxiomLayer } from "./Observability.ts";
import { Ai } from "./services/Ai.ts";
import { Email } from "./services/Email.ts";
import { Storage } from "./services/Storage.ts";

const ServicesLive = BetterAuth.layer.pipe(
  Layer.provideMerge(Layer.mergeAll(Database.layer, Email.layer, Ai.layer, Storage.layer)),
);

const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const { port } = yield* Env;
    return NodeHttpServer.layer(createServer, { port });
  }),
);

const MainLive = HttpRouter.serve(HttpLive).pipe(
  Layer.provide(ServicesLive),
  Layer.provide(ServerLive),
  Layer.provide(AxiomLayer),
  Layer.provide(Env.layer),
);

Layer.launch(MainLive).pipe(NodeRuntime.runMain);
