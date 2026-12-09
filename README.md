# SKU Fold

Copy one finished JPEG to multiple SKU filenames in a browser. A mapping row like `front.jpg,01,0041|0042` creates copies named `0041_01.jpg` and `0042_01.jpg` with the same bytes. Pick one folder per SKU or a flat ZIP. The archive includes a UTF-8 manifest for checking the handoff.

## Run locally

[Download the project ZIP](https://github.com/PCAaron/gpt-test/archive/refs/heads/main.zip), extract it, then open **web/index.html** in a modern desktop browser. Click **Try 2 photos × 4 SKUs**, review eight paths and choose **Download ZIP + manifest**. The two example JPEGs are generated locally. No installation or account is needed.

For development, use `git clone https://github.com/PCAaron/gpt-test.git`, then `cd gpt-test` and `python3 -m http.server 8000 --directory web --bind 127.0.0.1`. Open http://127.0.0.1:8000/.

## Use your own photos

1. Choose all the exported JPEGs for this batch. Each source filename must be unique and spelled exactly as in the mapping.
2. Import [example.csv](web/example.csv) with your own values, or paste three tab-separated columns including the header. Keep codes as text in spreadsheet software. For multiple SKUs use a pipe or a quoted comma list. Repeating a source on separate rows is allowed.
3. Correct missing inputs, unlisted files or duplicate target paths. Check the SKU, angle and final layout against your original order. Unzip the download into an empty directory and verify the manifest. Import columns as text to retain zeros. Spreadsheet formula prefixes in source names are escaped in the manifest.

Each SKU and view must start with an ASCII letter or digit, followed by up to 63 ASCII letters, digits, hyphens or underscores. Reserved device names are blocked. One physical line per row. The app accepts up to 500 copies and 128 MiB of expanded image data per batch. Large files may need smaller batches depending on available memory.

Files stay in this browser. There is no telemetry or remote processing. JPEG signatures are checked at export. There is no visual inspection, expected-shot inference, metadata stripping or Lightroom integration. Embedded metadata is preserved. The original files are never edited.

## Tests

With Node.js 22+ and Python 3 on PATH, run `node --test tests/pack.test.js`. Python's standard zipfile reader checks the archive independently. For the optional browser regression install Playwright and Chromium in your test environment and run `node tests/browser.cjs`. Set CHROMIUM to a local Chromium executable if needed.

The static source is in [web/](web/). See [search readiness](SEARCH.md) for domain configuration and repeatable discovery checks. No production hostname is assumed.
