declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    BUCKET: R2Bucket;
    ASSETS: Fetcher;
    CELLAR_OWNER_KEY?: string;
    OPENAI_API_KEY?: string;
    CELLAR_TEXT_MODEL?: string;
    CELLAR_VISION_MODEL?: string;
    CELLAR_VOICE_MODEL?: string;
  }
}
