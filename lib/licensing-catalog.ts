export type PositionGroup = "board" | "committee" | "executive" | "control" | "support";
export type PositionPhase = "existing" | "before_submission" | "before_commencement" | "first_year" | "post_licensing";
export type PositionSeed = {
  code: string;
  title: string;
  position_group: PositionGroup;
  reports_to: string | null;
  functional_reports_to: string | null;
  slots: number;
  phase: PositionPhase;
  independent_required: boolean;
  cbl_review_required: boolean;
  source_reference: "CD-COR-02.4";
};

// Working draft only. Changes require administrator review; these rows never imply appointments.
export const DEFAULT_LICENSING_POSITIONS: PositionSeed[] = [
  {code:"board_chair",title:"Chair of the Board",position_group:"board",reports_to:null,functional_reports_to:null,slots:1,phase:"existing",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"board_director",title:"Director",position_group:"board",reports_to:null,functional_reports_to:null,slots:1,phase:"existing",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"independent_ned",title:"Independent non-executive director",position_group:"board",reports_to:null,functional_reports_to:null,slots:3,phase:"before_submission",independent_required:true,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"company_secretary",title:"Company Secretary",position_group:"support",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"ceo",title:"Chief Executive Officer",position_group:"executive",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"existing",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"deputy_ceo",title:"Deputy Chief Executive Officer",position_group:"executive",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"cfo",title:"Chief Financial Officer",position_group:"executive",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"coo",title:"Chief Operating Officer",position_group:"executive",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"cio",title:"Chief Information Officer",position_group:"executive",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"chief_credit_officer",title:"Chief Credit Officer",position_group:"executive",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"cro",title:"Chief Risk Officer",position_group:"control",reports_to:"ceo",functional_reports_to:"risk_committee_chair",slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"compliance_mlro",title:"Chief Compliance Officer / MLRO",position_group:"control",reports_to:"ceo",functional_reports_to:"risk_committee_chair",slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"chief_internal_auditor",title:"Chief Internal Auditor",position_group:"control",reports_to:"ceo",functional_reports_to:"audit_committee_chair",slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"audit_committee_chair",title:"Audit Committee Chair",position_group:"committee",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:true,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"risk_committee_chair",title:"Risk Committee Chair",position_group:"committee",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:true,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"credit_committee_chair",title:"Credit Committee Chair",position_group:"committee",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:false,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"governance_committee_chair",title:"Governance, Nominations and Remuneration Committee Chair",position_group:"committee",reports_to:"board_chair",functional_reports_to:null,slots:1,phase:"before_submission",independent_required:true,cbl_review_required:true,source_reference:"CD-COR-02.4"},
  {code:"finance_manager",title:"Finance Manager",position_group:"support",reports_to:"cfo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"treasury_manager",title:"Treasury Manager",position_group:"support",reports_to:"cfo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"operations_manager",title:"Operations Manager",position_group:"support",reports_to:"coo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"customer_service_lead",title:"Customer Service Lead",position_group:"support",reports_to:"coo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"agent_network_manager",title:"Agent and Kiosk Network Manager",position_group:"support",reports_to:"coo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"it_systems_manager",title:"IT Systems Manager",position_group:"support",reports_to:"cio",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"information_security_officer",title:"Information Security Officer",position_group:"control",reports_to:"cio",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"credit_analysts",title:"Credit Analysts",position_group:"support",reports_to:"chief_credit_officer",functional_reports_to:null,slots:1,phase:"first_year",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"collections_recoveries",title:"Collections and Recoveries",position_group:"support",reports_to:"chief_credit_officer",functional_reports_to:null,slots:1,phase:"first_year",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"hr_manager",title:"Human Resources Manager",position_group:"support",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
  {code:"legal_counsel",title:"Legal Counsel",position_group:"support",reports_to:"ceo",functional_reports_to:null,slots:1,phase:"before_commencement",independent_required:false,cbl_review_required:false,source_reference:"CD-COR-02.4"},
];

export const LICENSING_ANSWER_FIELDS = [
  {code:"legal_name",label:"Full legal name",example:"As shown on your official identity document."},
  {code:"nationality",label:"Nationality",example:"List each citizenship you currently hold."},
  {code:"date_of_birth",label:"Date of birth",example:"YYYY-MM-DD"},
  {code:"residential_address",label:"Residential address",example:"Street, town or village, district, country."},
  {code:"identity_number",label:"Identity or passport number",example:"Enter the number exactly as printed on the document."},
  {code:"professional_qualifications",label:"Professional qualifications",example:"Qualification, institution, year and current professional membership."},
  {code:"employment_history",label:"Employment history",example:"Employer, position and dates for the last 10 years; explain any gaps."},
  {code:"other_directorships",label:"Other directorships and offices",example:"Organisation, role, country and whether the appointment is current."},
  {code:"financial_institution_interests",label:"Financial institution interests",example:"List ownership, control or material interests, including related parties."},
  {code:"conflicts_of_interest",label:"Actual or potential conflicts",example:"Describe the interest, who it relates to and how it could be managed."},
  {code:"regulatory_disclosures",label:"Regulatory and legal disclosures",example:"Include regulator findings, insolvency, litigation or criminal matters; state 'None' if applicable."},
  {code:"references",label:"Professional references",example:"Provide two referees, their organisation, role and business contact details."},
  {code:"declaration",label:"Declaration",example:"Confirm the information is complete and accurate, and agree to notify Citizen of material changes."},
] as const;

export const LICENSING_DOCUMENT_TYPES = ["identity","address","cv","qualifications","interests","assets_liabilities","tax_clearance","police_clearance","character_reference","bank_reference","source_of_capital"] as const;
