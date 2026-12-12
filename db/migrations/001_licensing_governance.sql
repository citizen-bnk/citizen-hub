-- Draft board and pre-licensing position catalogue from CD-COR-02.4.
-- These rows describe proposed positions only; they are never appointments or CBL approvals.
CREATE TABLE IF NOT EXISTS hub_licensing_positions (
  scope text NOT NULL CHECK (scope IN ('live','demonstration')),
  code text NOT NULL,
  title text NOT NULL,
  position_group text NOT NULL CHECK (position_group IN ('board','committee','executive','control','support')),
  reports_to text,
  functional_reports_to text,
  slots smallint NOT NULL DEFAULT 1 CHECK (slots > 0),
  phase text NOT NULL CHECK (phase IN ('existing','before_submission','before_commencement','first_year','post_licensing')),
  independent_required boolean NOT NULL DEFAULT false,
  cbl_review_required boolean NOT NULL DEFAULT false,
  source_reference text NOT NULL DEFAULT 'CD-COR-02.4',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','retired')),
  version integer NOT NULL DEFAULT 1,
  updated_by uuid REFERENCES hub_people(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope,code)
);

CREATE TABLE IF NOT EXISTS hub_licensing_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('live','demonstration')),
  person_id uuid NOT NULL REFERENCES hub_people(id),
  position_code text NOT NULL,
  rationale text NOT NULL DEFAULT '',
  nominated_by uuid NOT NULL REFERENCES hub_people(id),
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','collecting','under_review','ready_for_decision','withdrawn','approved_for_appointment')),
  consented_at timestamptz,
  review_note text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES hub_people(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope,person_id,position_code),
  FOREIGN KEY (scope,position_code) REFERENCES hub_licensing_positions(scope,code)
);
CREATE INDEX IF NOT EXISTS hub_licensing_candidates_person_idx ON hub_licensing_candidates(scope,person_id,status);
CREATE INDEX IF NOT EXISTS hub_licensing_candidates_position_idx ON hub_licensing_candidates(scope,position_code,status);

CREATE TABLE IF NOT EXISTS hub_licensing_candidate_answers (
  candidate_id uuid NOT NULL REFERENCES hub_licensing_candidates(id) ON DELETE CASCADE,
  field_code text NOT NULL,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id,field_code)
);

CREATE TABLE IF NOT EXISTS hub_licensing_candidate_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES hub_licensing_candidates(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('identity','address','cv','qualifications','interests','assets_liabilities','tax_clearance','police_clearance','character_reference','bank_reference','source_of_capital')),
  filename text NOT NULL,
  drive_file_id text NOT NULL,
  shared_link text NOT NULL CHECK (shared_link ~ '^https://(drive|docs)\.google\.com/'),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','accepted','needs_correction')),
  uploaded_by uuid NOT NULL REFERENCES hub_people(id),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES hub_people(id),
  reviewed_at timestamptz,
  review_note text NOT NULL DEFAULT '',
  UNIQUE (candidate_id,document_type,drive_file_id)
);
CREATE INDEX IF NOT EXISTS hub_licensing_candidate_documents_candidate_idx ON hub_licensing_candidate_documents(candidate_id,uploaded_at DESC);
