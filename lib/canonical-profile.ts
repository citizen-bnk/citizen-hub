import 'server-only';
import {signProfileProof} from './profile-proof';
import {ServiceIssue} from './db';
import type {Person,Role} from './contracts';
type Canonical={credentials_revoked_before:string|null;linked:boolean;person_id:string;provider_subject:string;email:string;roles:Role[];profile:Record<string,string|number|null>};
const base='https://citizenbank.co.ls/api/platform';
async function call(path:string,subject:string,method:string,body='',use='profile'){
 try{
  const token=signProfileProof(subject,method,body,process.env.PROFILE_SERVICE_SECRET||'',use);
  const response=await fetch(base+'/'+path,{method,headers:{'x-citizen-profile-token':token,'content-type':'application/json'},...(body?{body}:{}),cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(response.status===409)throw new ServiceIssue('PROFILE_CHANGED','Your shared profile needs review or changed elsewhere. Reload before saving.',409);
  if(response.status===422)throw new ServiceIssue('PROFILE_VALIDATION','Check the profile information and try again.',422);
  if(response.status===403)throw new ServiceIssue('PROFILE_RESTRICTED','Your Citizen account cannot access this profile.',403);
  if(response.status===423)throw new ServiceIssue('ACCOUNT_DORMANT','Request account reactivation on the Citizen website.',423);
  if(!response.ok)throw new ServiceIssue(response.status===404?'PROFILE_NOT_LINKED':'SHARED_PROFILE_UNAVAILABLE',response.status===404?'Your shared Citizen profile is not yet linked. Sign in with your verified Citizen account.':'The shared Citizen profile could not be accessed. Please retry.',response.status===404?409:503);
  return await response.json() as Canonical;
 }catch(error){if(error instanceof ServiceIssue)throw error;throw new ServiceIssue('SHARED_PROFILE_UNAVAILABLE','The shared Citizen profile could not be reached. Please retry.');}
}
export const canonicalBySubject=(subject:string,method='GET',body='')=>call('subject-service',subject,method,body);
export async function linkCanonical(subject:string,email:string,name:string,verified:boolean){
 if(verified)await call('identity-service',subject,'POST',JSON.stringify({email,name,verified:true}),'identity-link');
 return canonicalBySubject(subject);
}
export function overlayCanonical(person:Person,canonical:Canonical):Person{
 const p=canonical.profile; const str=(key:string)=>typeof p[key]==='string'?p[key] as string:'';
 return {...person,shared_identity:{identity_type:str('identity_type'),id_country_of_issue:str('id_country_of_issue'),id_number:str('id_number'),nationality:str('nationality'),date_of_birth:str('date_of_birth'),state_province:str('state_province'),postal_code:str('postal_code'),linkedin_profile:str('linkedin_profile')},display_name:str('full_name')||person.display_name,email:canonical.email||person.email,
  phone:str('phone'),country:str('country'),street_address:str('street_address'),city:str('city'),
  occupation:str('occupation'),employer:str('employer'),bio:str('bio'),version:Number(p.version)||1,
  roles:canonical.roles,role_profiles:{...person.role_profiles,investor:{source_of_funds:str('source_of_funds'),investor_type:str('investor_type'),investment_purpose:str('investment_purpose')}}};
}
