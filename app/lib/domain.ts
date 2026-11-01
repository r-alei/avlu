export const CATEGORIES = ["Genel", "Hizmet", "Sipariş", "Temizlik", "Ortam"] as const;
export const STATUS = ["Yeni", "İlgileniliyor", "Çözüldü"];
export type Feedback = { id: string; category: string; message: string; tableNumber: number | null; status: number; reply: string; createdAt: number; updatedAt: number };
export type QRLink = {code:string; tableNumber:number};
export type Role = "owner"|"manager"|"staff";
export type CafeContext = {id:string;organizationId:string;name:string;branch:string;organizationSlug:string;branchSlug:string;tableCount:number;primaryColor:string;backgroundColor:string;logoUrl:string|null;customerPath:string};
export type Plan = "free"|"premium";
// Free covers one small venue; premium lifts the limits. Price is shown on the landing page and the upgrade prompts.
export const PLAN_LIMITS={free:{branches:1,tables:10,members:2,historyDays:30},premium:{branches:Infinity,tables:200,members:Infinity,historyDays:Infinity}} as const;
export const PREMIUM_PRICE="499 ₺";
// Where premium requests go (e.g. "mailto:satis@ornek.com"). Empty: the premium card sends people to the free sign-up.
export const PREMIUM_CONTACT="";
export const UPGRADE_HINT="Premium'a geçerek bu sınırı kaldırabilirsiniz.";
export type BranchAccess = CafeContext & {role:Role;plan:Plan};
export type OrganizationRecord={id:string;name:string;slug:string;primaryColor:string;backgroundColor:string;logoUrl:string|null;plan?:Plan;storedPlan?:Plan;planUntil?:number|null};
export type BranchRecord={id:string;organizationId:string;name:string;slug:string;tableCount:number;customerPath?:string|null};
export const DEFAULT_THEME={primaryColor:"#162620",backgroundColor:"#c5e3ef"};
export class AppError extends Error { constructor(message: string, public status = 400) {super(message);} }

export function validateSubmission(input: Record<string, unknown>) {
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 500) throw new AppError("Lütfen 1–500 karakterlik bir mesaj yazın.");
  if (!CATEGORIES.includes(input.category as typeof CATEGORIES[number])) throw new AppError("Geçerli bir konu seçin.");
  if (typeof input.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token)) throw new AppError("Takip bağlantısı oluşturulamadı. Sayfayı yenileyin.");
  if (input.website) throw new AppError("Bildirim gönderilemedi.");
  if (typeof input.shareTable !== "boolean") throw new AppError("Masa tercihinizi kontrol edin.");
  if (typeof input.qrCode !== "string" || !/^[a-f0-9]{32}$/.test(input.qrCode)) throw new AppError("QR bağlantısı geçersiz.", 404);
  return { message, category: input.category as string, token: input.token, shareTable: input.shareTable, qrCode: input.qrCode };
}

export type StoredSubmission = { cafe_id: string; message: string; category: string; table_number: number | null };

export function assertMatchingSubmission(previous: StoredSubmission | null, expected: StoredSubmission) {
  if (!previous || previous.cafe_id !== expected.cafe_id || previous.message !== expected.message || previous.category !== expected.category || previous.table_number !== expected.table_number) {
    throw new AppError("Bu gönderim anahtarı daha önce kullanıldı. Takip bağlantınızı açın veya yeni bildirim başlatın.", 409);
  }
}

export async function persistSubmission(
  expected: StoredSubmission,
  ops: { findExisting: () => Promise<StoredSubmission | null>; checkRateLimit: () => Promise<void>; insertNew: () => Promise<boolean> },
): Promise<200 | 201> {
  const previous = await ops.findExisting();
  if (previous) {
    assertMatchingSubmission(previous, expected);
    return 200;
  }
  await ops.checkRateLimit();
  if (await ops.insertNew()) return 201;
  assertMatchingSubmission(await ops.findExisting(), expected);
  return 200;
}

export function validateTransition(current:number, target:unknown, reply:unknown) {
  if (typeof target !== "number" || target !== current+1 || target>2) throw new AppError("Bildirim başka bir ekranda güncellenmiş olabilir. Listeyi yenileyin.",409);
  if(typeof reply !== "string" || reply.trim().length>300 || !reply.trim()) throw new AppError("Müşteriye 1–300 karakterlik bir durum mesajı yazın.");
  return {status:target,reply:reply.trim()};
}

export function textValue(value:unknown,label:string,max=80){if(typeof value!=="string"||!value.trim()||value.trim().length>max)throw new AppError(`${label}: 1–${max} karakter girin.`);return value.trim();}
export function slugValue(value:unknown){const slug=textValue(value,"Adres",60).toLowerCase();if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new AppError("Adres yalnızca küçük İngilizce harf, rakam ve kısa çizgi içerebilir.");return slug;}
// Turkish names become ASCII addresses: "Kahve Durağı" -> "kahve-duragi".
export function slugify(value:string){return value.toLocaleLowerCase("tr").replace(/[çğıöşü]/g,c=>({ç:"c",ğ:"g",ı:"i",ö:"o",ş:"s",ü:"u"})[c]!).normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");}
export function emailValue(value:unknown){const email=textValue(value,"E-posta",254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new AppError("Geçerli bir e-posta girin.");return email;}
export function tableCountValue(value:unknown){if(typeof value!=="number"||!Number.isInteger(value)||value<1||value>200)throw new AppError("Masa sayısı 1–200 arasında olmalı.");return value;}
function luminance(hex:string){const values=hex.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function colorValue(value:unknown){if(typeof value!=="string"||!/^#[a-f0-9]{6}$/i.test(value))throw new AppError("Geçerli bir renk seçin.");return value.toLowerCase();}
export function validateTheme(primary:unknown,background:unknown){const primaryColor=colorValue(primary),backgroundColor=colorValue(background);if(contrast(primaryColor,"#ffffff")<4.5)throw new AppError("Buton rengi daha koyu olmalı; beyaz yazı yeterince okunmuyor.");return {primaryColor,backgroundColor};}
export function headerColors(background:string){const foreground=contrast(background,"#fffdf5")>=4.5?"#fffdf5":"#162620";return {foreground,heading:foreground};}
export function allowsRole(role:Role,manage=false){return !manage||role==="owner"||role==="manager";}
