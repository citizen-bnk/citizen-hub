import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePerson } from "@/lib/session";
import { query,ServiceIssue } from "@/lib/db";
import { can,driveReference } from "@/lib/contracts";
import { LICENSING_DOCUMENT_TYPES,LICENSING_ANSWER_FIELDS,DEFAULT_LICENSING_POSITIONS } from "@/lib/licensing-catalog";
import { requireOrigin,failure } from "@/lib/http";

const admins=["staff","back_office","admin"] as const;
const inputSchema=z.discriminatedUnion("action",[
 z.object({action:z.literal("seed_structure")} ),
 z.object({action:z.literal("create_position"),code:z.string().min(3).max(80),title:z.string().trim().min(3).max(150),position_group:z.enum(["board","committee","executive","control","support"]),reports_to:z.string().nullable(),functional_reports_to:z.string().nullable(),slots:z.number().int().min(1).max(100),phase:z.enum(["existing","before_submission","before_commencement","first_year","post_licensing"]),independent_required:z.boolean(),cbl_review_required:z.boolean(),status:z.enum(["draft","approved","retired"])}),
 z.object({action:z.literal("update_position"),code:z.string().min(2).max(80),expected_version:z.number().int().positive(),title:z.string().trim().min(3).max(150),position_group:z.enum(["board","committee","executive","control","support"]),reports_to:z.string().nullable(),functional_reports_to:z.string().nullable(),slots:z.number().int().min(1).max(100),phase:z.enum(["existing","before_submission","before_commencement","first_year","post_licensing"]),independent_required:z.boolean(),cbl_review_required:z.boolean(),status:z.enum(["draft","approved","retired"])}),
 z.object({action:z.literal("nominate"),person_id:z.string().uuid(),position_code:z.string().min(2).max(80),rationale:z.string().trim().max(1000).default("")}),
 z.object({action:z.literal("consent"),candidate_id:z.string().uuid()}),
 z.object({action:z.literal("answer"),candidate_id:z.string().uuid(),field_code:z.string(),value:z.string().trim().min(1).max(5000)}),
 z.object({action:z.literal("add_document"),candidate_id:z.string().uuid(),document_type:z.enum(LICENSING_DOCUMENT_TYPES),filename:z.string().trim().min(1).max(180),shared_link:z.string().url().max(1000)}),
 z.object({action:z.literal("review_document"),candidate_id:z.string().uuid(),document_id:z.string().uuid(),status:z.enum(["accepted","needs_correction"]),note:z.string().trim().max(1000).default("")}),
 z.object({action:z.literal("review_candidate"),candidate_id:z.string().uuid(),status:z.enum(["under_review","collecting","ready_for_decision","approved_for_appointment","withdrawn"]),note:z.string().trim().max(1000).default("")}),
]);
const serialize=(row:Record<string,unknown>)=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,v instanceof Date?v.toISOString():v]));
const answerCodes=new Set<string>(LICENSING_ANSWER_FIELDS.map(field=>field.code));
const documentCodes=new Set<string>(LICENSING_DOCUMENT_TYPES);

async function candidateOwned(id:string,personId:string,scope:string){
 const rows=await query<{id:string;person_id:string;position_code:string;status:string;consented_at:string|null;contact_email:string|null;display_name:string}>(`SELECT c.id,c.person_id,c.position_code,c.status,c.consented_at,p.email AS contact_email,p.display_name
 FROM hub_licensing_candidates c JOIN hub_people p ON p.id=c.person_id WHERE c.id=$1 AND c.scope=$2`,[id,scope]);
 if(!rows[0])throw new ServiceIssue("CANDIDATE_NOT_FOUND","This candidate record is no longer available.",404);
 if(rows[0].person_id!==personId&&!can((await requirePerson()).roles,admins))throw new ServiceIssue("CANDIDATE_ACCESS_DENIED","You can only open your own licensing checklist.",403);
 return rows[0];
}

async function requireAdmin(person:Awaited<ReturnType<typeof requirePerson>>){
 if(!person||!can(person.roles,admins))throw new ServiceIssue("LICENSING_ADMIN_REQUIRED","Licensing administration is restricted to authorised staff.",403);
}

async function validateParent(scope:string,child:string,parent:string|null){
 if(!parent)return;
 if(parent===child)throw new ServiceIssue("INVALID_REPORTING_LINE","A position cannot report to itself.",422);
 const [result]=await query<{exists:boolean;cycle:boolean}>(`WITH RECURSIVE chain(code,path,cycle) AS (
  SELECT $2::text,ARRAY[$2::text],$2=$3
  UNION ALL
  SELECT p.reports_to,chain.path||p.reports_to,p.reports_to=$3 OR p.reports_to=ANY(chain.path)
  FROM chain JOIN hub_licensing_positions p ON p.scope=$1 AND p.code=chain.code
  WHERE p.reports_to IS NOT NULL AND NOT chain.cycle
 ) SELECT EXISTS(SELECT 1 FROM hub_licensing_positions WHERE scope=$1 AND code=$2) AS exists,COALESCE(bool_or(cycle),false) AS cycle FROM chain`,[scope,parent,child]);
 if(!result?.exists)throw new ServiceIssue("REPORTING_POSITION_UNAVAILABLE","Choose an existing reporting position.",422);
 if(result.cycle)throw new ServiceIssue("REPORTING_CYCLE","This reporting line would create an organogram cycle.",422);
}

export async function GET(){try{
 const person=await requirePerson();
 if(!can(person.roles,["candidate","board_member","investor","shareholder",...admins]))throw new ServiceIssue("LICENSING_ACCESS_DENIED","This workspace is not available to your account.",403);
 const admin=can(person.roles,admins);
 const positions=await query<Record<string,unknown>>(`SELECT p.*,COALESCE(c.candidate_count,0)::int AS candidate_count FROM hub_licensing_positions p LEFT JOIN
  (SELECT scope,position_code,count(*) FILTER(WHERE status<>'withdrawn') AS candidate_count FROM hub_licensing_candidates GROUP BY scope,position_code) c
  ON c.scope=p.scope AND c.position_code=p.code WHERE p.scope=$1 ${admin?"":"AND p.status='approved'"}
  ORDER BY CASE p.position_group WHEN 'board' THEN 0 WHEN 'committee' THEN 1 WHEN 'control' THEN 2 WHEN 'executive' THEN 3 ELSE 4 END,p.title`,[person.scope]);
 const candidates=admin?await query<Record<string,unknown>>(`SELECT c.*,p.display_name,p.email,lp.title AS position_title,
  (SELECT count(*)::int FROM hub_licensing_candidate_answers a WHERE a.candidate_id=c.id) AS answer_count,
  (SELECT count(*)::int FROM hub_licensing_candidate_documents d WHERE d.candidate_id=c.id) AS document_count
  FROM hub_licensing_candidates c JOIN hub_people p ON p.id=c.person_id JOIN hub_licensing_positions lp ON lp.scope=c.scope AND lp.code=c.position_code
  WHERE c.scope=$1 AND c.status<>'withdrawn' ORDER BY c.updated_at DESC`,[person.scope]):await query<Record<string,unknown>>(`SELECT c.*,p.display_name,p.email,lp.title AS position_title,
  (SELECT count(*)::int FROM hub_licensing_candidate_answers a WHERE a.candidate_id=c.id) AS answer_count,
  (SELECT count(*)::int FROM hub_licensing_candidate_documents d WHERE d.candidate_id=c.id) AS document_count
  FROM hub_licensing_candidates c JOIN hub_people p ON p.id=c.person_id JOIN hub_licensing_positions lp ON lp.scope=c.scope AND lp.code=c.position_code
  WHERE c.scope=$1 AND c.person_id=$2 AND c.status<>'withdrawn' ORDER BY c.updated_at DESC`,[person.scope,person.id]);
 const eligible=admin?await query<Record<string,unknown>>(`SELECT p.id,p.display_name,p.email,COALESCE(array_agg(DISTINCT m.role) FILTER(WHERE m.role IS NOT NULL),ARRAY[]::text[]) AS roles
  FROM hub_people p LEFT JOIN hub_memberships m ON m.person_id=p.id AND m.active
  WHERE p.scope=$1 AND p.active AND (m.role IN ('investor','shareholder','candidate','board_member') OR EXISTS(SELECT 1 FROM hub_investments i WHERE i.person_id=p.id AND i.scope=p.scope))
  GROUP BY p.id ORDER BY p.display_name`,[person.scope]):[];
 const ownAnswers=candidates.length?await query<Record<string,unknown>>(`SELECT a.candidate_id,a.field_code,a.value FROM hub_licensing_candidate_answers a JOIN hub_licensing_candidates c ON c.id=a.candidate_id WHERE c.scope=$1 ${admin?"":"AND c.person_id=$2"}`,admin?[person.scope]:[person.scope,person.id]):[];
 const ownDocuments=candidates.length?await query<Record<string,unknown>>(`SELECT d.id,d.candidate_id,d.document_type,d.filename,d.shared_link,d.status,d.review_note,d.uploaded_at FROM hub_licensing_candidate_documents d JOIN hub_licensing_candidates c ON c.id=d.candidate_id WHERE c.scope=$1 ${admin?"":"AND c.person_id=$2"} ORDER BY d.uploaded_at DESC`,admin?[person.scope]:[person.scope,person.id]):[];
 return NextResponse.json({positions:positions.map(serialize),candidates:candidates.map(serialize),eligible:eligible.map(serialize),answers:ownAnswers.map(serialize),documents:ownDocuments.map(serialize),permissions:{manage:admin,seed:person.roles.includes("super_admin"),candidate:candidates.length>0},source:"CD-COR-02.4 working draft"},{headers:{"Cache-Control":"private, no-store"}});
}catch(error){return failure(error);}}

export async function POST(request:Request){try{
 requireOrigin(request);const person=await requirePerson();const input=inputSchema.parse(await request.json());
 if(input.action==="seed_structure"){
  if(!person.roles.includes("super_admin"))throw new ServiceIssue("SUPER_ADMIN_REQUIRED","Only a Super Admin can seed the working draft position catalogue.",403);
  const data=JSON.stringify(DEFAULT_LICENSING_POSITIONS);
  for(const scope of ["live","demonstration"]){await query(`INSERT INTO hub_licensing_positions(scope,code,title,position_group,reports_to,functional_reports_to,slots,phase,independent_required,cbl_review_required,source_reference)
   SELECT $1,p.code,p.title,p.position_group,p.reports_to,p.functional_reports_to,p.slots,p.phase,p.independent_required,p.cbl_review_required,p.source_reference
   FROM jsonb_to_recordset($2::jsonb) AS p(code text,title text,position_group text,reports_to text,functional_reports_to text,slots smallint,phase text,independent_required boolean,cbl_review_required boolean,source_reference text)
   ON CONFLICT(scope,code) DO NOTHING`,[scope,data]);}
  return NextResponse.json({ok:true,seeded:DEFAULT_LICENSING_POSITIONS.length});
 }
 if(input.action==="create_position"){
  await requireAdmin(person);if(input.status==="approved"&&!person.roles.includes("super_admin"))throw new ServiceIssue("SUPER_ADMIN_REQUIRED","Only a Super Admin can approve a position in the working structure.",403);
  await validateParent(person.scope,input.code,input.reports_to);await validateParent(person.scope,input.code,input.functional_reports_to);
  await query(`INSERT INTO hub_licensing_positions(scope,code,title,position_group,reports_to,functional_reports_to,slots,phase,independent_required,cbl_review_required,status,source_reference,updated_by)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'administrator-maintained',$12)`,[person.scope,input.code,input.title,input.position_group,input.reports_to,input.functional_reports_to,input.slots,input.phase,input.independent_required,input.cbl_review_required,input.status,person.id]);
  await query("INSERT INTO hub_audit(actor_id,action,resource_type,resource_id,scope) VALUES($1,'licensing.position_created','licensing_position',$2,$3)",[person.id,input.code,person.scope]);
  return NextResponse.json({ok:true});
 }
 if(input.action==="update_position"){
  await requireAdmin(person);if(input.status==="approved"&&!person.roles.includes("super_admin"))throw new ServiceIssue("SUPER_ADMIN_REQUIRED","Only a Super Admin can approve a position in the working structure.",403);
  await validateParent(person.scope,input.code,input.reports_to);await validateParent(person.scope,input.code,input.functional_reports_to);
  const rows=await query<{code:string}>(`UPDATE hub_licensing_positions SET title=$3,position_group=$4,reports_to=$5,functional_reports_to=$6,slots=$7,phase=$8,independent_required=$9,cbl_review_required=$10,status=$11,version=version+1,updated_by=$12,updated_at=now()
   WHERE scope=$1 AND code=$2 AND version=$13 RETURNING code`,[person.scope,input.code,input.title,input.position_group,input.reports_to,input.functional_reports_to,input.slots,input.phase,input.independent_required,input.cbl_review_required,input.status,person.id,input.expected_version]);
  if(!rows[0])throw new ServiceIssue("POSITION_CHANGED","This position changed elsewhere or is no longer available. Reload before saving.",409);
  await query("INSERT INTO hub_audit(actor_id,action,resource_type,resource_id,scope) VALUES($1,'licensing.position_updated','licensing_position',$2,$3)",[person.id,input.code,person.scope]);
  return NextResponse.json({ok:true});
 }
 if(input.action==="nominate"){
  await requireAdmin(person);
  const eligible=await query<{id:string}>(`SELECT p.id FROM hub_people p WHERE p.id=$1 AND p.scope=$2 AND p.active AND (
   EXISTS(SELECT 1 FROM hub_memberships m WHERE m.person_id=p.id AND m.active AND m.role IN('investor','shareholder','candidate','board_member')) OR
   EXISTS(SELECT 1 FROM hub_investments i WHERE i.person_id=p.id AND i.scope=p.scope))`,[input.person_id,person.scope]);
  if(!eligible[0])throw new ServiceIssue("EXISTING_IDENTITY_REQUIRED","Choose an existing investor, shareholder, subscriber or applicant. No new duplicate profile was created.",422);
  const rows=await query<{id:string}>(`INSERT INTO hub_licensing_candidates(scope,person_id,position_code,rationale,nominated_by)
   SELECT $1,p.id,lp.code,$4,$3 FROM hub_people p JOIN hub_licensing_positions lp ON lp.scope=p.scope AND lp.code=$2 AND lp.status<>'retired'
   WHERE p.id=$3 AND p.scope=$1 ON CONFLICT(scope,person_id,position_code) DO UPDATE SET rationale=EXCLUDED.rationale,updated_at=now() RETURNING id`,[person.scope,input.position_code,input.person_id,input.rationale]);
  if(!rows[0])throw new ServiceIssue("POSITION_NOT_AVAILABLE","Select an approved position from the current working structure.",409);
  await query("INSERT INTO hub_memberships(person_id,role,active) VALUES($1,'candidate',true) ON CONFLICT(person_id,role) DO UPDATE SET active=true",[input.person_id]);
  await query("INSERT INTO hub_notifications(person_id,title,body,path,scope) VALUES($1,'Licensing information requested','A position proposal is ready for you to review. It does not constitute an appointment.','/licensing',$2)",[input.person_id,person.scope]);
  await query("INSERT INTO hub_audit(actor_id,action,resource_type,resource_id,scope) VALUES($1,'licensing.candidate_nominated','licensing_candidate',$2,$3)",[person.id,rows[0].id,person.scope]);
  return NextResponse.json({ok:true,id:rows[0].id});
 }
 const candidate=await candidateOwned(input.candidate_id,person.id,person.scope);
 if(input.action==="consent"){
  if(candidate.person_id!==person.id)throw new ServiceIssue("CANDIDATE_ACCESS_DENIED","Only the proposed person can accept this request.",403);
  await query("UPDATE hub_licensing_candidates SET consented_at=COALESCE(consented_at,now()),status='collecting',updated_at=now() WHERE id=$1",[input.candidate_id]);
  return NextResponse.json({ok:true});
 }
 if(input.action==="answer"){
  if(!answerCodes.has(input.field_code))throw new ServiceIssue("ANSWER_FIELD_INVALID","Choose a field from the licensing checklist.",422);
  if(candidate.person_id!==person.id||!candidate.consented_at||candidate.status!=="collecting")throw new ServiceIssue("CANDIDATE_CHECKLIST_LOCKED","Accept the information request before editing your checklist.",403);
  await query(`INSERT INTO hub_licensing_candidate_answers(candidate_id,field_code,value) VALUES($1,$2,$3)
   ON CONFLICT(candidate_id,field_code) DO UPDATE SET value=EXCLUDED.value,updated_at=now()`,[input.candidate_id,input.field_code,input.value]);
  await query("UPDATE hub_licensing_candidates SET updated_at=now() WHERE id=$1",[input.candidate_id]);
  return NextResponse.json({ok:true});
 }
 if(input.action==="add_document"){
  if(!documentCodes.has(input.document_type))throw new ServiceIssue("DOCUMENT_TYPE_INVALID","Choose a requested evidence type.",422);
  if(candidate.person_id!==person.id||!candidate.consented_at||candidate.status!=="collecting")throw new ServiceIssue("CANDIDATE_CHECKLIST_LOCKED","Accept the information request before adding evidence.",403);
  let reference;try{reference=driveReference(input.shared_link);}catch{throw new ServiceIssue("DRIVE_LINK_REQUIRED","Enter a valid Google Drive shared link for the evidence file.",422);}
  await query(`INSERT INTO hub_licensing_candidate_documents(candidate_id,document_type,filename,drive_file_id,shared_link,uploaded_by)
   VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(candidate_id,document_type,drive_file_id) DO UPDATE SET filename=EXCLUDED.filename,shared_link=EXCLUDED.shared_link,status='submitted',review_note=''`,[input.candidate_id,input.document_type,input.filename,reference.fileId,reference.url,person.id]);
  await query("UPDATE hub_licensing_candidates SET updated_at=now() WHERE id=$1",[input.candidate_id]);
  return NextResponse.json({ok:true});
 }
 if(input.action==="review_document"){
  await requireAdmin(person);if(input.status==="needs_correction"&&!input.note)throw new ServiceIssue("REVIEW_NOTE_REQUIRED","Explain what needs to be corrected.",422);
  const changed=await query<{id:string}>(`UPDATE hub_licensing_candidate_documents SET status=$3,review_note=$4,reviewed_by=$5,reviewed_at=now()
   WHERE id=$1 AND candidate_id=$2 RETURNING id`,[input.document_id,input.candidate_id,input.status,input.note,person.id]);
  if(!changed[0])throw new ServiceIssue("DOCUMENT_NOT_FOUND","This evidence item is no longer available.",404);
  if(input.status==="needs_correction"){
   await query("UPDATE hub_licensing_candidates SET status='collecting',review_note=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1",[input.candidate_id,input.note,person.id]);
   await query("INSERT INTO hub_notifications(person_id,title,body,path,scope) VALUES($1,'Evidence needs an update',$2,'/licensing',$3)",[candidate.person_id,input.note,person.scope]);
  }
  await query("INSERT INTO hub_audit(actor_id,action,resource_type,resource_id,scope) VALUES($1,'licensing.evidence_reviewed','licensing_candidate_document',$2,$3)",[person.id,input.document_id,person.scope]);
  return NextResponse.json({ok:true});
 }
 await requireAdmin(person);
 if(input.status==="approved_for_appointment"){
  if(!person.roles.includes("super_admin"))throw new ServiceIssue("SUPER_ADMIN_REQUIRED","Only a Super Admin can approve a candidate for appointment consideration.",403);
  if(!input.note)throw new ServiceIssue("DECISION_REFERENCE_REQUIRED","Enter the board or shareholder decision reference.",422);
  if(candidate.status!=="ready_for_decision")throw new ServiceIssue("REVIEW_INCOMPLETE","Complete the checklist and evidence review before approving this candidate for appointment consideration.",409);
 }
 if(input.status==="ready_for_decision"){
  const [answerCount]=await query<{n:number}>(`SELECT count(*)::int AS n FROM hub_licensing_candidate_answers WHERE candidate_id=$1 AND field_code=ANY($2::text[])`,[input.candidate_id,LICENSING_ANSWER_FIELDS.map(field=>field.code)]);
  const [documentCount]=await query<{n:number}>(`SELECT count(DISTINCT document_type)::int AS n FROM hub_licensing_candidate_documents WHERE candidate_id=$1 AND status='accepted' AND document_type=ANY($2::text[])`,[input.candidate_id,["identity","address","cv","qualifications","tax_clearance","police_clearance","character_reference","bank_reference"]]);
  if(!candidate.consented_at||answerCount.n!==LICENSING_ANSWER_FIELDS.length||documentCount.n!==8)throw new ServiceIssue("REVIEW_INCOMPLETE","The candidate declaration and accepted evidence checklist are incomplete.",409);
 }
 await query("UPDATE hub_licensing_candidates SET status=$2,review_note=$3,reviewed_by=$4,reviewed_at=now(),updated_at=now() WHERE id=$1",[input.candidate_id,input.status,input.note,person.id]);
 await query("INSERT INTO hub_notifications(person_id,title,body,path,scope) VALUES($1,'Licensing checklist updated',$2,'/licensing',$3)",[candidate.person_id,`Your licensing checklist status is now ${input.status.replaceAll('_',' ')}. This status is not a formal board appointment.`,person.scope]);
 await query("INSERT INTO hub_audit(actor_id,action,resource_type,resource_id,scope) VALUES($1,'licensing.candidate_reviewed','licensing_candidate',$2,$3)",[person.id,input.candidate_id,person.scope]);
 return NextResponse.json({ok:true});
}catch(error){return failure(error);}}
