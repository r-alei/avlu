import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../chatgpt-auth";
import { AppError, CAFE } from "./domain";

export function db():D1Database {if(!env.DB)throw new AppError("Veritabanına şu anda ulaşılamıyor. Lütfen tekrar deneyin.",503);return env.DB;}
export async function sha256(value:string){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");}
export function randomToken(bytes=16){return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),b=>b.toString(16).padStart(2,"0")).join("");}
export async function requireAdmin(){
 const user=await getChatGPTUser();
 if(!user)throw new AppError("İşletme hesabınızla giriş yapın.",401);
 const member=await db().prepare("SELECT user_id FROM admin_members WHERE user_id=? AND cafe_id=?").bind(user.userId,CAFE.id).first();
 if(member)return user;
 // Only the deployment owner's configured verified email may bootstrap membership.
 // Subsequent authorization uses the Site-scoped stable user ID.
 if(!env.ADMIN_EMAIL || user.email.toLowerCase()!==env.ADMIN_EMAIL.toLowerCase())throw new AppError("Bu şubeye erişim yetkiniz bulunmuyor.",403);
 await db().prepare("INSERT OR IGNORE INTO admin_members (user_id,cafe_id,created_at) VALUES (?,?,?)").bind(user.userId,CAFE.id,Date.now()).run();
 return user;
}
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});}
export function failure(error:unknown){return json({error:error instanceof AppError?error.message:"İşlem tamamlanamadı. Lütfen tekrar deneyin."},error instanceof AppError?error.status:500);}
export async function readBody(request:Request):Promise<Record<string,unknown>>{
 if(request.headers.get("sec-fetch-site")==="cross-site")throw new AppError("Bu isteğe izin verilmiyor.",403);
 const origin=request.headers.get("origin");
 if(origin && origin!==new URL(request.url).origin)throw new AppError("Bu isteğe izin verilmiyor.",403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))throw new AppError("Geçersiz istek biçimi.",415);
 const reader=request.body?.getReader();if(!reader)throw new AppError("Boş istek.");
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();throw new AppError("Mesaj çok uzun.",413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
 try{const body=JSON.parse(new TextDecoder().decode(bytes));if(!body||Array.isArray(body)||typeof body!=="object")throw new Error();return body;}catch{throw new AppError("İstek okunamadı.");}
}
export async function rateLimit(request:Request){
 const ip=request.headers.get("cf-connecting-ip")||"unavailable";
 const now=Date.now();const bucket=Math.floor(now/600000);
 const key=await sha256(`${env.RATE_LIMIT_SALT||"local-preview"}:${ip}:${bucket}`);
 const row=await db().prepare("INSERT INTO rate_limits (key,hits,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits").bind(key,now+600000).first<{hits:number}>();
 if(row && row.hits>(ip==="unavailable"?50:10))throw new AppError("Kısa sürede çok fazla bildirim gönderildi. Biraz sonra tekrar deneyin.",429);
 await db().prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now).run();
}
export const feedbackColumns="id,category,message,table_number AS tableNumber,status,reply,created_at AS createdAt,updated_at AS updatedAt";
