-- The brief's ten tables ("Data model"). Migrations only go forward.
-- The lists in the check constraints are copies of src/domain/vocabulary.ts.
--
-- tenant_id: the only multi-tenancy the brief asks for. It is on device and run;
-- other rows reach it through those. Requirements are shared law and have none.
--
-- Statuses (run.status, finding.status) have no listed values yet: the steps
-- that write them will constrain them.
--
-- Offsets count from 0, start included and end excluded. Whether they count
-- characters or bytes is fixed by step 3, when text is first parsed.

CREATE TABLE device (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'default',
  name text NOT NULL,
  class text NOT NULL,
  is_active boolean NOT NULL,
  has_software boolean NOT NULL,
  is_sterile boolean NOT NULL,
  version text NOT NULL
);

CREATE TABLE document (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  device_id bigint NOT NULL CONSTRAINT document_device_fk REFERENCES device,
  title text NOT NULL,
  version text NOT NULL,
  sha256 text NOT NULL
);

-- No embedding column yet: its size depends on the embedding model, which step 3
-- chooses from its retrieval evals. Step 3's migration adds column and index.
CREATE TABLE section (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id bigint NOT NULL CONSTRAINT section_document_fk REFERENCES document,
  heading text NOT NULL,
  ordinal integer NOT NULL,
  text text NOT NULL,
  start_offset integer NOT NULL,
  end_offset integer NOT NULL,
  -- English: the language of the planned documents.
  tsv tsvector NOT NULL GENERATED ALWAYS AS (to_tsvector('english', text)) STORED,
  CONSTRAINT section_offsets_range CHECK (start_offset >= 0 AND end_offset > start_offset)
);
CREATE INDEX section_tsv_index ON section USING gin (tsv);

CREATE TABLE requirement (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL,
  reference text NOT NULL,
  version text NOT NULL,
  text_paraphrase text NOT NULL,
  applicability_rule text NOT NULL
);

-- The two ends can point at different tables, so no foreign key can guard them.
-- The allowed combinations are checked; that both rows exist is up to the code
-- that writes edges (step 4).
CREATE TABLE edge (
  from_type text NOT NULL,
  from_id bigint NOT NULL,
  relation text NOT NULL,
  to_type text NOT NULL,
  to_id bigint NOT NULL,
  PRIMARY KEY (from_type, from_id, relation, to_type, to_id),
  CONSTRAINT edge_triple_allowed CHECK (
    (from_type = 'device' AND relation = 'applies_to' AND to_type = 'requirement')
    OR (from_type = 'finding' AND relation = 'checks' AND to_type = 'requirement')
    OR (from_type = 'finding' AND relation = 'cites' AND to_type = 'section')
  )
);

CREATE TABLE run (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'default',
  device_id bigint NOT NULL CONSTRAINT run_device_fk REFERENCES device,
  workflow_id text NOT NULL CONSTRAINT run_workflow_id_unique UNIQUE,
  model text NOT NULL,
  prompt_version text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  cost_usd numeric(12, 6),
  status text NOT NULL
);

-- verdict, judge_score and routing may be empty: a finding is stored as invalid
-- even when the model's output breaks the schema, so there may be none.
CREATE TABLE finding (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id bigint NOT NULL CONSTRAINT finding_run_fk REFERENCES run,
  requirement_id bigint NOT NULL CONSTRAINT finding_requirement_fk REFERENCES requirement,
  verdict text CONSTRAINT finding_verdict_allowed CHECK (verdict IN ('met', 'partly_met', 'missing', 'not_applicable')),
  reason text NOT NULL,
  judge_score double precision CONSTRAINT finding_judge_score_range CHECK (judge_score BETWEEN 0 AND 1),
  routing text CONSTRAINT finding_routing_allowed CHECK (routing IN ('auto_accepted', 'expert_review')),
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE citation (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  finding_id bigint NOT NULL CONSTRAINT citation_finding_fk REFERENCES finding,
  section_id bigint NOT NULL CONSTRAINT citation_section_fk REFERENCES section,
  start_offset integer NOT NULL,
  end_offset integer NOT NULL,
  quote text NOT NULL,
  CONSTRAINT citation_offsets_range CHECK (start_offset >= 0 AND end_offset > start_offset)
);

CREATE TABLE review (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  finding_id bigint NOT NULL CONSTRAINT review_finding_fk REFERENCES finding,
  reviewer text NOT NULL,
  decision text NOT NULL CONSTRAINT review_decision_allowed CHECK (decision IN ('accept', 'edit', 'reject')),
  edited_verdict text CONSTRAINT review_edited_verdict_allowed CHECK (edited_verdict IN ('met', 'partly_met', 'missing', 'not_applicable')),
  comment text,
  decided_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE eval_case (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  requirement_id bigint NOT NULL CONSTRAINT eval_case_requirement_fk REFERENCES requirement,
  device_id bigint NOT NULL CONSTRAINT eval_case_device_fk REFERENCES device,
  expected_verdict text NOT NULL CONSTRAINT eval_case_expected_verdict_allowed CHECK (expected_verdict IN ('met', 'partly_met', 'missing', 'not_applicable')),
  expected_section_ids bigint[] NOT NULL DEFAULT '{}',
  source text NOT NULL CONSTRAINT eval_case_source_allowed CHECK (source IN ('seed', 'expert_review'))
);

-- The brief keeps the expected sections in an array, which can't carry a foreign
-- key. These triggers stand in for one: no missing section can be named, and a
-- named section can't be deleted, given a new id or truncated away.
--
-- One limit remains. Under REPEATABLE READ or SERIALIZABLE, a delete, id change
-- or truncate whose snapshot is older than a concurrently committed eval case
-- does not see that case, and leaves it naming a missing section. A real foreign key
-- would not. READ COMMITTED, the default, has no such gap.
CREATE FUNCTION eval_case_expected_sections_exist() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  wanted bigint;
  found bigint;
BEGIN
  SELECT count(*) INTO wanted FROM (SELECT DISTINCT unnest(NEW.expected_section_ids)) AS w;
  -- Locks the rows, so that a concurrent delete waits for this transaction.
  SELECT count(*) INTO found
    FROM (SELECT id FROM section WHERE id = ANY (NEW.expected_section_ids) FOR KEY SHARE) AS s;
  IF found <> wanted THEN
    RAISE EXCEPTION 'eval_case.expected_section_ids names a missing section'
      USING ERRCODE = 'foreign_key_violation', CONSTRAINT = 'eval_case_expected_section_ids_fk';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER eval_case_expected_sections_exist
  BEFORE INSERT OR UPDATE OF expected_section_ids ON eval_case
  FOR EACH ROW EXECUTE FUNCTION eval_case_expected_sections_exist();

CREATE FUNCTION section_not_expected_by_eval_case() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM eval_case WHERE OLD.id = ANY (expected_section_ids)) THEN
    RAISE EXCEPTION 'section % is expected by an eval case', OLD.id
      USING ERRCODE = 'foreign_key_violation', CONSTRAINT = 'eval_case_expected_section_ids_fk';
  END IF;
  -- A BEFORE trigger's return value is the row that goes on: OLD lets a delete
  -- happen, and an update has to hand back NEW to keep its change.
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER section_not_expected_by_eval_case
  BEFORE DELETE OR UPDATE OF id ON section
  FOR EACH ROW EXECUTE FUNCTION section_not_expected_by_eval_case();

-- TRUNCATE fires no row trigger. It is refused while any eval case names any
-- section, also when it arrives by a cascade from document or device.
CREATE FUNCTION section_truncate_keeps_expected() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM eval_case WHERE cardinality(expected_section_ids) > 0) THEN
    RAISE EXCEPTION 'sections are expected by eval cases'
      USING ERRCODE = 'foreign_key_violation', CONSTRAINT = 'eval_case_expected_section_ids_fk';
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER section_truncate_keeps_expected
  BEFORE TRUNCATE ON section
  FOR EACH STATEMENT EXECUTE FUNCTION section_truncate_keeps_expected();
