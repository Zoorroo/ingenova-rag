# Ingénova Doc

> Assistant documentaire pour un bureau d’études structure fictif : il ne répond qu’à partir des documents autorisés, cite la page, et dit quand il ne sait pas.

Portfolio project for a fictional client. Ingénova is a 40-person structural engineering firm whose procedures, calculation-note templates, site minutes and wiki are scattered. Juniors spend their time searching, then ask a senior. This app is the internal assistant that was missing: it answers only from documents the reader is allowed to see, cites the document and the page, and refuses when the corpus does not contain the answer.

The company, the people and the documents are invented. Nothing here is a client result.

![Conversation with citations and a refusal](docs/screenshots/desktop-assistant.png)

![Indexed sources](docs/screenshots/desktop-sources.png)

![Assistant on a phone](docs/screenshots/mobile-assistant.png)

## What it does

- Ingest PDF, Word (`.docx`) and Markdown. Text is extracted with page numbers, split into passages, and embedded.
- Hybrid search: cosine similarity on pgvector plus full-text rank, then a small reranker.
- Streaming chat. Citation marks open the passage, with the folder, the version and why that passage was kept.
- Conversation history per person.
- Admin console: collections, upload, re-index, document ACL, audit log, model settings.
- An evaluation page runs a fixed set of questions, including questions the persona must not be able to answer, and reports source recall and refusal accuracy.
- Chat and embeddings are pluggable: OpenAI-compatible, or Mistral as the EU-hosted option. Demo mode uses neither.

## Demo mode

`npm install && npm run dev` is enough. There is no Docker, no Supabase, and no API key. Demo mode is the default (`DEMO_MODE` unset or `true`).

Embeddings are a deterministic hashed bag-of-words (384 dimensions, L2-normalised, with bigrams). Answers are extractive: the assistant quotes sentences from the passages it kept, or it refuses. The same functions run in Vitest, so a refusal or a citation does not depend on a network.

| Person | Email | Role | What they can read |
| --- | --- | --- | --- |
| Léa Tissier | `lea.tissier@ingenova.example` | Structural engineer | Procedures, forms, calculation templates, wiki |
| Marc Duval | `marc.duval@ingenova.example` | Project manager | Procedures, forms, site minutes, wiki |
| Camille Bernard | `camille.bernard@ingenova.example` | Quality lead (admin) | Everything, plus the console |
| Noah Petit | `noah.petit@ingenova.example` | Intern | Wiki only |

Shared password: `ingenova-demo`.

Léa already has a conversation about pouring a slab. Asking her about a steel-deck slab (`dalle sur bac acier`) is refused. The same question, asked by Marc, is answered from the site minutes he is allowed to read — and Léa’s refusal does not mention that document.

## Architecture

```mermaid
flowchart LR
  subgraph ingest [Ingestion]
    file[PDF / DOCX / Markdown]
    extract[Extract text and pages]
    chunk[Chunk with section and page]
    embed[Embed]
    store[(Postgres + pgvector)]
    file --> extract --> chunk --> embed --> store
  end

  subgraph query [Question]
    q[Question]
    acl[ACL filter]
    hybrid[Vector + full text]
    rerank[Rerank]
    gate{Above threshold?}
    answer[Grounded answer with citations]
    refuse[Refusal]
    q --> acl --> hybrid --> rerank --> gate
    gate -->|yes| answer
    gate -->|no| refuse
    store --> acl
  end
```

In demo mode the store is an in-memory repository seeded at process start. The retrieval functions are the same ones the Supabase path uses after `match_chunks` returns candidates. Switching `DEMO_MODE=false` points the repository at Supabase; switching `LLM_PROVIDER` points embeddings and the final wording at OpenAI-compatible APIs or Mistral. The threshold and the grounded prompt stay.

## Data model

| Table | Role |
| --- | --- |
| `profiles` | Person, team, role. Filled from `auth.users` metadata. A user cannot update their own role. |
| `collections` | A source: SharePoint, network folder, Notion, or a manual import. |
| `documents` | One controlled document: code, version, status, `visible_teams[]`, `visible_roles[]`. |
| `document_bodies` | Extracted text kept for re-indexing. Not granted to `authenticated`. |
| `chunks` | Passage, page, section, `vector(384)`, generated `tsvector`. |
| `conversations`, `messages` | History and feedback. A person only sees their own. |
| `eval_questions`, `eval_runs` | The test set and its results. Admin only. |
| `audit_events` | Questions, refusals, imports, ACL edits. Admin read. |

An empty `visible_teams` or `visible_roles` array means “everyone” on that axis. Admins always read.

## Access control

The rule lives in `private.can_read_document` and is repeated by the demo repository:

a person can read a document when they are an admin, or when their team is allowed (or the team list is empty) and their role is allowed (or the role list is empty).

`chunks`, `documents` and `collections` have forced row-level security. `anon` has no grants. `match_chunks` is `security invoker`, so RLS still applies, and it also calls `can_read_document`. Chat search uses the signed-in user’s Supabase client, not the secret key.

Ingestion, re-indexing and ACL edits use the secret key only after the route has checked that the caller is the quality lead. The webhook `POST /api/ingest/sync` is closed unless `INGEST_WEBHOOK_SECRET` is set, and the header is compared in constant time.

A refusal uses the same sentence whether the passage does not exist or the reader is not allowed to see it. The assistant does not reveal that a hidden document contains the answer.

## Evaluation

Ten questions ship with the corpus (`src/lib/data/questions.ts`). Six expect a specific document code. Four expect a refusal: the topic is absent, or the persona is not allowed to read the document that has it.

On this seed, with the local embedder:

| Metric | Result |
| --- | --- |
| Source recall | 6 / 6 (100%) |
| Refusal accuracy | 10 / 10 (100%) |

Recall is “at least one expected code is cited”. Refusal accuracy is “the assistant refused exactly when the case says it must”. The admin page runs the same scoring. It measures retrieval and the threshold. With a remote model, the wording is produced by that model from the same passages; the score on the page stays a retrieval score, so a run does not spend tokens and does not flake.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with one of the accounts above.

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```

`npm run generate:seed` rewrites `supabase/seed.sql` from the TypeScript corpus. Do not edit that file by hand.

Copy `.env.example` when you leave demo mode. There is no `.env` in the repo.

## Deploy

Vercel for the app, Supabase free tier for Postgres, Auth and pgvector.

1. Create a Supabase project. Run `supabase/migrations/20261204120000_init.sql`, then `supabase/seed.sql` (SQL editor, or `supabase db reset` locally). The seed creates four Auth users with the password `ingenova-demo`.
2. In Vercel, set `DEMO_MODE=false`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
3. Set `LLM_PROVIDER=mistral` and `MISTRAL_API_KEY` for EU hosting, or `LLM_PROVIDER=openai` with `OPENAI_BASE_URL`, `OPENAI_API_KEY`, and the chat and embedding model names. OpenAI embeddings are requested at 384 dimensions. Mistral’s 1024-dimension vectors are averaged down to the column size.
4. If you change the embedding provider after the seed, re-index. The seed vectors are the demo embedder.
5. Optional: import `n8n/sync-sources.json`. It is a documented nightly push to `POST /api/ingest/sync`. It is not executed by this repo, and it contains no secret. Set `INGEST_WEBHOOK_SECRET` and `INGENOVA_BASE_URL` in n8n.

## Trade-offs

- **Demo embeddings are lexical.** A hashed bag-of-words will not match a paraphrase that shares no stems. The out-of-vocabulary gate is what makes “dalle sur bac acier” a refusal for Léa instead of a vague answer about ordinary slabs. A real embedding model replaces that gate with cosine distance; the threshold and the grounded prompt remain.
- **One vector size.** pgvector needs a fixed dimension. 384 lets `text-embedding-3-small` use its native Matryoshka cut. Mistral is projected by averaging. Re-index after changing provider.
- **Extractive answers quote the passage.** They stay grounded and testable, and they can include a neighbouring sentence from a passage that matched the question. A hosted model writes the prose, still instructed to cite `[n]` and to refuse when the passages are not enough.
- **DOCX pages are estimated** (about 2 500 characters, unless the file contains form feeds). PDF pages and Markdown `<!-- page: N -->` markers are real.
- **The evaluation loads the index** and scores it in process. That is the right size for this corpus. A much larger index would call `match_chunks` per persona instead.
- **The demo store is memory in the Node process.** Two serverless instances would not share uploads. Supabase is the shared store once `DEMO_MODE=false`.
- **The n8n workflow assumes the caller already parsed SharePoint or Notion into the JSON schema.** It does not embed a connector credential.

## Layout

```
src/lib/rag        chunking, embeddings, hybrid search, rerank, answers
src/lib/data       fictional corpus, demo repository, Supabase repository
src/app            French UI: chat, admin, evaluation
supabase           migration, RLS, generated seed
e2e                Playwright: citation, refusal, ACL, upload, evaluation
n8n                optional sync workflow
```
