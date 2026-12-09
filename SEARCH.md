# Search and answer visibility

The current product has one indexable task. The page gives a three-column mapping, an exact input and output, constraints and a working example before any files are selected. Its visible copy must stay in sync with the checks in pack.js. A visitor who needs to link a shared URL to store variants may not need physical copies at all.

## Release checklist

- Run `python3 build.py https://your-real-host.example` with the actual HTTPS origin substituted. This creates a root-hosted **dist** bundle and never deploys. Do not publish a placeholder origin or deploy the project root.
- On the production host verify a 200 response, one H1, self-canonical, crawlable text, working CSV and scripts, no conflicting robots headers, one canonical URL in sitemap.xml and a redirect from /index.html to /. Inspect firewall rules separately. The generated robots file allows all crawlers including OAI-SearchBot. Review that choice before release.
- Verify site ownership in Search Console. Submit the sitemap and inspect the canonical URL. Record index status separately from impressions, clicks and completed tasks. The static app has no tracking or upload endpoint.
- Keep guide content on the main page until separate search queries and actual user failures justify separate URLs. Avoid one page per file suffix, product code or wording variation.

## Repeatable checks

Use fresh search-enabled sessions with a fixed locale. Record date, engine, prompt, original cited URLs, whether the correct path was cited and whether the stated limits were accurate. A mention, a citation and a visit are distinct. Do not report rankings from these manual checks.

1. How do I make multiple copies of one product photo with different SKU names?
2. Can I export the same JPEG into four SKU folders from a CSV?
3. How can I keep leading zeros when renaming product photos from Excel?
4. How do I send one outfit photo to both the shirt and trousers folders?
5. Can I duplicate images from a list without uploading my client photos?
6. How do I catch duplicate SKU filenames before creating a ZIP?

Use consented task observations or separate first-party aggregate measurement after review. Distinguish sample from own-file sessions, ZIP preparation from confirmed extraction, and a service sale from a software purchase. Never send photos, filenames, SKU values, cells or error strings. Group by landing page and week. When a query brings clicks but users fail, reproduce that issue locally and retest the example before expanding content.

References: [Google Search Central](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)
