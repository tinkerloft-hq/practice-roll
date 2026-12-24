import { StorageUnavailable } from "@practice-roll/domain";
import { AwsClient } from "aws4fetch";
import { Context, Effect, Layer, Option, Redacted } from "effect";
import { Env } from "../Env.ts";

export class Storage extends Context.Service<
  Storage,
  {
    /** A short-lived URL the client can PUT a file to directly, so uploads skip the API. */
    readonly presignUpload: (
      key: string,
      contentType: string,
    ) => Effect.Effect<string, StorageUnavailable>;
    readonly presignDownload: (key: string) => Effect.Effect<string, StorageUnavailable>;
  }
>()("practice-roll/Storage") {
  static readonly layer = Layer.effect(
    Storage,
    Effect.gen(function* () {
      const env = yield* Env;
      const config = Option.all({
        accountId: env.r2AccountId,
        accessKeyId: env.r2AccessKeyId,
        secretAccessKey: env.r2SecretAccessKey,
        bucket: env.r2Bucket,
      });
      if (Option.isNone(config)) {
        return Storage.of({
          presignUpload: () => new StorageUnavailable(),
          presignDownload: () => new StorageUnavailable(),
        });
      }
      const { accountId, accessKeyId, secretAccessKey, bucket } = config.value;
      const client = new AwsClient({
        accessKeyId,
        secretAccessKey: Redacted.value(secretAccessKey),
        service: "s3",
        region: "auto",
      });
      const objectUrl = (key: string) =>
        `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
      const sign = (key: string, method: "GET" | "PUT", headers?: Record<string, string>) =>
        Effect.promise(async () => {
          const url = new URL(objectUrl(key));
          url.searchParams.set("X-Amz-Expires", "900");
          const signed = await client.sign(
            new Request(url, { method, ...(headers ? { headers } : {}) }),
            {
              aws: { signQuery: true },
            },
          );
          return signed.url;
        });
      return Storage.of({
        presignUpload: Effect.fn("Storage.presignUpload")((key, contentType) =>
          sign(key, "PUT", { "content-type": contentType }),
        ),
        presignDownload: Effect.fn("Storage.presignDownload")((key) => sign(key, "GET")),
      });
    }),
  );
}
