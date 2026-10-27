import { runtimeEnv } from "../../../lib/runtime";
import { AppError } from "../../../lib/domain";
import { db,json,failure,checkOrigin,boundedBytes,randomToken } from "../../../lib/server";
import { requireOrganizationManager } from "../../../lib/tenancy";
import { inspectLogo,LOGO_MAX } from "../../../lib/images";
type Context={params:Promise<{organizationId:string}>};
export async function GET(_request:Request,context:Context){try{const env=runtimeEnv();const {organizationId}=await context.params;const logo=await db().prepare("SELECT logo_key,logo_type FROM branding WHERE organization_id=?").bind(organizationId).first<{logo_key:string|null;logo_type:string|null}>();if(!logo?.logo_key||!env.BUCKET)throw new AppError("Logo bulunamadı.",404);const object=await env.BUCKET.get(logo.logo_key);if(!object)throw new AppError("Logo bulunamadı.",404);return new Response(object.body,{headers:{"Content-Type":logo.logo_type||"application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"public, max-age=60","Content-Security-Policy":"default-src 'none'; sandbox","ETag":object.httpEtag}});}catch(e){return failure(e);}}
export async function POST(request:Request,context:Context){try{
 const env=runtimeEnv();
 const {organizationId}=await context.params;await requireOrganizationManager(organizationId);checkOrigin(request);
 if(!env.BUCKET)throw new AppError("Logo depolama henüz hazır değil.",503);
 const mime=request.headers.get("content-type")?.toLowerCase()||"";const bytes=await boundedBytes(request,LOGO_MAX);inspectLogo(bytes,mime);
 const old=await db().prepare("SELECT logo_key FROM branding WHERE organization_id=?").bind(organizationId).first<{logo_key:string|null}>();if(!old)throw new AppError("İşletme bulunamadı.",404);
 const now=Date.now(),key=`logos/${organizationId}/${randomToken()}`;await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:mime}});
 try{await db().prepare("UPDATE branding SET logo_key=?,logo_type=?,updated_at=? WHERE organization_id=?").bind(key,mime,now,organizationId).run();}catch(error){await env.BUCKET.delete(key);throw error;}
 // Old objects are intentionally retained; concurrent uploads cannot delete the winning logo.
 return json({logoUrl:`/api/logo/${organizationId}?v=${now}`});
}catch(e){return failure(e);}}
