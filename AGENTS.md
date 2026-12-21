# Project rules

- AI calls run only in Lovable Cloud edge functions (`supabase/functions/<name>`) through `@lovable.dev/ai-gateway`, behind a signed-in caller check; the browser never calls a model. Why: the gateway key bills the workspace and must stay server-side.
- AI output that feeds a decision is stored in its own table written only by the edge function (service role); users get column-limited update rights for their review. Why: users must not be able to forge scores.
