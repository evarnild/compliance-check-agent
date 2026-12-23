-- Step 3: what loading and searching need (§3 spec, B3 and B5-B7).

-- A changed or removed document stays, so that a citation keeps its text; it is
-- marked, and no longer searched.
ALTER TABLE document ADD COLUMN replaced_at timestamptz;
CREATE UNIQUE INDEX document_one_current ON document (device_id, title) WHERE replaced_at IS NULL;
-- Also when an earlier text comes back: its row is used again.
ALTER TABLE document ADD CONSTRAINT document_content_unique UNIQUE (device_id, title, sha256);

-- Heading and body are searched together (src/domain/search-text.ts).
ALTER TABLE section DROP COLUMN tsv;
ALTER TABLE section ADD COLUMN tsv tsvector NOT NULL
  GENERATED ALWAYS AS (to_tsvector('english', heading || E'\n' || text)) STORED;
CREATE INDEX section_tsv_index ON section USING gin (tsv);
ALTER TABLE section ADD COLUMN search_md5 text NOT NULL GENERATED ALWAYS AS (md5(heading || E'\n' || text)) STORED;
ALTER TABLE requirement ADD COLUMN query_md5 text NOT NULL GENERATED ALWAYS AS (md5(text_paraphrase)) STORED;

-- One per model, kind and text: a text is paid for once, whichever document or
-- requirement it belongs to. 1024 is what every candidate model supplies. No
-- vector index: at this size PostgreSQL reads all rows, which is exact.
CREATE TABLE embedding (
  model text NOT NULL,
  kind text NOT NULL CONSTRAINT embedding_kind_allowed CHECK (kind IN ('document', 'query')),
  text_md5 text NOT NULL,
  embedding vector(1024) NOT NULL,
  PRIMARY KEY (model, kind, text_md5)
);

ALTER TABLE requirement ADD CONSTRAINT requirement_key_unique UNIQUE (source, reference, version);
ALTER TABLE device ADD CONSTRAINT device_name_unique UNIQUE (tenant_id, name);
-- Seed cases follow the files; expert reviews may add more for the same pair.
CREATE UNIQUE INDEX eval_case_seed_unique ON eval_case (requirement_id, device_id) WHERE source = 'seed';
