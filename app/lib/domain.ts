export const CAFE = { id: "avlu-moda", name: "Avlu", branch: "Moda şubesi" };
export const CATEGORIES = ["Genel", "Hizmet", "Sipariş", "Temizlik", "Ortam"] as const;
export const STATUS = ["Yeni", "İlgileniliyor", "Çözüldü"];
export type Feedback = { id: string; category: string; message: string; tableNumber: number | null; status: number; reply: string; createdAt: number; updatedAt: number };
export type QRLink = {code:string; tableNumber:number};
export class AppError extends Error { constructor(message: string, public status = 400) {super(message);} }

export function validateSubmission(input: Record<string, unknown>) {
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 500) throw new AppError("Lütfen 1–500 karakterlik bir mesaj yazın.");
  if (!CATEGORIES.includes(input.category as typeof CATEGORIES[number])) throw new AppError("Geçerli bir konu seçin.");
  if (typeof input.token !== "string" || !/^[a-f0-9]{64}$/.test(input.token)) throw new AppError("Takip bağlantısı oluşturulamadı. Sayfayı yenileyin.");
  if (input.website) throw new AppError("Bildirim gönderilemedi.");
  if (typeof input.shareTable !== "boolean") throw new AppError("Masa tercihinizi kontrol edin.");
  if (input.qrCode && (typeof input.qrCode !== "string" || !/^[a-f0-9]{32}$/.test(input.qrCode))) throw new AppError("QR bağlantısı geçersiz.",404);
  return { message, category: input.category as string, token: input.token, shareTable: input.shareTable, qrCode: typeof input.qrCode === "string" ? input.qrCode : null };
}

export function validateTransition(current:number, target:unknown, reply:unknown) {
  if (typeof target !== "number" || target !== current+1 || target>2) throw new AppError("Bildirim başka bir ekranda güncellenmiş olabilir. Listeyi yenileyin.",409);
  if(typeof reply !== "string" || reply.trim().length>300 || !reply.trim()) throw new AppError("Müşteriye 1–300 karakterlik bir durum mesajı yazın.");
  return {status:target,reply:reply.trim()};
}
