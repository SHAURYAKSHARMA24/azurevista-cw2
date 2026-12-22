# Local portfolio maintenance - 20 December 2026

Original COM682 application remains a single-user Azure demo. Codex-assisted maintenance adds upload cleanup, compensating Blob deletion on metadata failure, restricted image MIME types, consistent extensions, safe 500 responses and JSON-object validation. It does not implement identity or tenant isolation.

Run `npm ci --ignore-scripts`, `npm run check` and `npm test` in `api/`. Behavioural tests execute the actual handlers with mocked Azure, multipart and filesystem boundaries. Handler tests verify success and failure paths without credentials or network calls. Additional multipart tests use real FormData/Formidable and temporary local files; Azure boundaries remain mocked. They are **not Azure end-to-end evidence**. Frontend compilation is also a local check only.

Blob Storage holds bytes; Cosmos stores metadata in `/userId` partitions. Upload spans two services without a transaction. Compensation is best-effort: timeouts may mean Cosmos committed despite an error, and failed cleanup may leave orphaned blobs. Reconciliation and fault-injection against isolated services remain necessary. Delete similarly removes metadata then attempts Blob cleanup.

Remaining implementation limits: request body is fully buffered before multipart parsing; MIME is client-supplied, not content inspection; multipart requests are limited to 11 MiB after buffering (10 MiB per file), with parser-error cleanup; listing uses fetchAll without pagination; no ETag concurrency control, identity enforcement or rate limits. Do not call this production-secure or claim atomic uploads. A public/private metadata flag does not protect images.

Deployment prerequisites: separately configured Function settings, valid Blob/Cosmos permissions and partition key, explicit frontend API base URL, reviewed CORS/identity/storage policy and resource-cost approval. Do not deploy with the current anonymous shared-user access model for private content.

Historical URLs in coursework are not verified deployments today. No Azure resources were provisioned, contacted or modified in this preparation. Keep local.settings.json, environment files and credentials out of Git. Historical commit exposure, if discovered, cannot be corrected by deleting current files alone.
