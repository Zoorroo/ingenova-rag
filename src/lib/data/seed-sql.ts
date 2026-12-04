import type { MemoryState } from "./state";
import { COLLECTIONS, PROFILES } from "./corpus";
import { evalQuestions } from "./questions";

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function nullable(value: string | null): string {
  return value === null ? "null" : quote(value);
}

function textArray(values: string[]): string {
  if (values.length === 0) return "'{}'::text[]";
  return `array[${values.map(quote).join(", ")}]::text[]`;
}

function vector(values: number[]): string {
  return `'[${values.map((value) => value.toFixed(6)).join(",")}]'::extensions.vector`;
}

function rows(lines: string[]): string {
  return lines.map((line) => `  (${line})`).join(",\n");
}

export function renderSeedSql(state: MemoryState): string {
  const users = PROFILES.map((profile) => {
    const meta = [
      `'provider', 'email'`,
      `'providers', jsonb_build_array('email')`,
      `'role', ${quote(profile.role)}`,
      `'team', ${quote(profile.team)}`,
      `'full_name', ${quote(profile.fullName)}`,
      `'initials', ${quote(profile.initials)}`,
      `'title', ${quote(profile.title)}`,
    ].join(", ");
    return `insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, email_change_token_current, recovery_token,
  is_sso_user, is_anonymous
) values (
  '00000000-0000-0000-0000-000000000000',
  ${quote(profile.id)},
  'authenticated',
  'authenticated',
  ${quote(profile.email)},
  extensions.crypt(${quote("ingenova-demo")}, extensions.gen_salt('bf')),
  now(),
  jsonb_build_object(${meta}),
  '{}'::jsonb,
  now(),
  now(),
  '', '', '', '', '',
  false,
  false
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  ${quote(profile.id)},
  ${quote(profile.id)},
  ${quote(profile.id)},
  jsonb_build_object('sub', ${quote(profile.id)}, 'email', ${quote(profile.email)}),
  'email',
  now(),
  now(),
  now()
);`;
  }).join("\n\n");

  const collections = rows(
    COLLECTIONS.map((collection) =>
      [quote(collection.id), quote(collection.name), quote(collection.shortName), quote(collection.kind), quote(collection.syncLabel), quote(collection.folder)].join(", "),
    ),
  );

  const documents = rows(
    state.documents.map((document) =>
      [
        quote(document.id),
        quote(document.collectionId),
        quote(document.code),
        quote(document.title),
        quote(document.versionLabel),
        quote(document.folder),
        quote(document.mime),
        String(document.pageCount),
        quote(document.status),
        nullable(document.statusDetail),
        textArray(document.teams),
        textArray(document.roles),
        document.indexedAt ? `${quote(document.indexedAt)}::timestamptz` : "null",
      ].join(", "),
    ),
  );

  const bodies = rows(
    state.documents.map((document) => [quote(document.id), quote(document.extractedText)].join(", ")),
  );

  const chunks = rows(
    state.chunks.map((chunk) =>
      [
        quote(chunk.id),
        quote(chunk.documentId),
        String(chunk.page),
        quote(chunk.section),
        quote(chunk.content),
        String(chunk.tokenCount),
        vector(chunk.embedding),
      ].join(", "),
    ),
  );

  const questions = rows(
    evalQuestions().map((question) =>
      [
        quote(question.id),
        quote(question.question),
        quote(question.personaId),
        textArray(question.expectedCodes),
        question.expectRefusal ? "true" : "false",
      ].join(", "),
    ),
  );

  const conversations = rows(
    state.conversations.map((conversation) =>
      [quote(conversation.id), quote(conversation.userId), quote(conversation.title), `${quote(conversation.createdAt)}::timestamptz`].join(", "),
    ),
  );

  const messages = rows(
    state.messages.map((message) =>
      [
        quote(message.id),
        quote(message.conversationId),
        quote(message.role),
        quote(message.content),
        `${quote(JSON.stringify(message.citations))}::jsonb`,
        message.meta ? `${quote(JSON.stringify(message.meta))}::jsonb` : "null",
        `${quote(message.createdAt)}::timestamptz`,
      ].join(", "),
    ),
  );

  const audit = rows(
    state.audit.map((event) =>
      [
        quote(event.id),
        event.actorId ? quote(event.actorId) : "null",
        quote(event.actorName),
        quote(event.action),
        quote(event.detail),
        `${quote(event.createdAt)}::timestamptz`,
      ].join(", "),
    ),
  );

  return `-- Generated from src/lib/data/state.ts. Do not edit by hand.
-- Regenerate with: npm run generate:seed
-- Every mailbox below signs in with the password ingenova-demo.
-- Profiles are created by private.handle_new_user from raw_app_meta_data.

${users}

insert into public.collections (id, name, short_name, kind, sync_label, folder) values
${collections};

insert into public.documents (
  id, collection_id, code, title, version_label, folder, mime, page_count, status,
  status_detail, visible_teams, visible_roles, indexed_at
) values
${documents};

insert into public.document_bodies (document_id, extracted_text) values
${bodies};

insert into public.chunks (id, document_id, page, section, content, token_count, embedding) values
${chunks};

insert into public.eval_questions (id, question, persona_id, expected_codes, expect_refusal) values
${questions};

insert into public.conversations (id, user_id, title, created_at) values
${conversations};

insert into public.messages (id, conversation_id, role, content, citations, meta, created_at) values
${messages};

insert into public.audit_events (id, actor_id, actor_name, action, detail, created_at) values
${audit};
`;
}
