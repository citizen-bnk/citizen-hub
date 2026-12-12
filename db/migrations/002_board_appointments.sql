-- Formal appointment records remain distinct from candidate review and draft positions.
ALTER TABLE hub_memberships ADD COLUMN IF NOT EXISTS grant_source text NOT NULL DEFAULT 'manual';

CREATE TABLE IF NOT EXISTS hub_board_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('live','demonstration')),
  candidate_id uuid NOT NULL REFERENCES hub_licensing_candidates(id),
  person_id uuid NOT NULL REFERENCES hub_people(id),
  position_code text NOT NULL,
  resolution_reference text NOT NULL,
  resolution_date date NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  cbl_review_required boolean NOT NULL,
  cbl_decision_reference text NOT NULL DEFAULT '',
  cbl_decision_date date,
  status text NOT NULL CHECK (status IN ('pending_cbl','active','ended')),
  end_resolution_reference text NOT NULL DEFAULT '',
  recorded_by uuid NOT NULL REFERENCES hub_people(id),
  updated_by uuid NOT NULL REFERENCES hub_people(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (scope,position_code) REFERENCES hub_licensing_positions(scope,code),
  CHECK (effective_to IS NULL OR effective_to >= effective_from)
);
CREATE INDEX IF NOT EXISTS hub_board_appointments_position_idx ON hub_board_appointments(scope,position_code,status);
CREATE INDEX IF NOT EXISTS hub_board_appointments_person_idx ON hub_board_appointments(scope,person_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS hub_board_appointments_current_candidate_idx ON hub_board_appointments(scope,candidate_id) WHERE status IN ('pending_cbl','active');
