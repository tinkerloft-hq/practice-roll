# In-browser splitter

The quick split on the visitor's own graphics card. This is the `stem-worker` crate of [Stemyla](https://github.com/lloydmeta/stemyla) by Lloyd Chan, unmodified, under MIT ([LICENSE-MIT](LICENSE-MIT)). `crates.txt` lists the crates compiled into it and their licences.

Generated files, don't edit. To rebuild them, with Rust and `wasm-bindgen` 0.2.130 installed:

```sh
git clone https://github.com/lloydmeta/stemyla && cd stemyla
git checkout e964168644622794193cd99b0a8bd0f7f32fed8f
cargo build -p stem-worker --target wasm32-unknown-unknown --profile web-release
wasm-bindgen --target web --no-typescript --out-dir <this folder> target/wasm32-unknown-unknown/web-release/stem-worker.wasm
```

The weights aren't here. The worker downloads [bs-roformer-sw](https://huggingface.co/lumabeat/bs-roformer-sw) from Hugging Face, checks its SHA-256 and keeps it in the browser. Their licence is unknown.
