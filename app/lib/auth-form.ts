export const PASSWORD_MIN_LENGTH = 6;

export function singleQueryValue(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function waitText(seconds: number): string {
  return seconds > 90 ? `${Math.ceil(seconds / 60)} dk` : `${Math.max(1, Math.ceil(seconds))} sn`;
}

export function authErrorMessage(payload: unknown, status?: number): string {
  if (status === 429 && payload && typeof payload === "object" && "code" in payload && payload.code === "EMAIL_RATE_LIMITED") {
    const seconds = "retryAfter" in payload && typeof payload.retryAfter === "number" ? payload.retryAfter : 60;
    return `Yeni e-posta için ${waitText(seconds)} bekle.`;
  }
  if (status === 429) return "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.";
  if (status === 403 && payload && typeof payload === "object" && "error" in payload && payload.error === "Bu isteğe izin verilmiyor.") return "Bu adresten girişe izin verilmiyor. Uygulamanın doğru adresini kullanarak tekrar dene.";
  // 503 = server configuration problem (email sender, origin, secret); show the server's reason.
  if (status === 503 && payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") return payload.error;
  const code = payload && typeof payload === "object" && "code" in payload ? payload.code : null;
  switch (code) {
    case "INVALID_USERNAME_OR_PASSWORD":
    case "INVALID_EMAIL_OR_PASSWORD": return "E-posta, kullanıcı adı veya parola hatalı.";
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "INVALID_USERNAME": return "Kullanıcı adı 3–30 karakter olmalı; yalnızca harf (a–z), rakam, nokta ve alt çizgi kullan.";
    case "USERNAME_IS_IMMUTABLE":
    case "USERNAME_ALREADY_SET": return "Hesabının kullanıcı adı zaten belirlenmiş. Giriş yapabilirsin.";
    case "USERNAME_IS_ALREADY_TAKEN":
    case "USERNAME_TAKEN": return "Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç.";
    case "EMAIL_NOT_VERIFIED": return "Önce e-posta adresini doğrula.";
    case "INVALID_TOKEN": return "Sıfırlama bağlantısı geçersiz veya süresi dolmuş.";
    case "PASSWORD_TOO_SHORT": return `Parola en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`;
    case "PASSWORD_TOO_LONG": return "Parola çok uzun.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL": return "Bu adresle hesabın varsa giriş yapabilirsin.";
    case "TOO_MANY_REQUESTS": return "Çok fazla deneme yapıldı. Biraz sonra tekrar dene.";
    default: return "İşlem tamamlanamadı. Tekrar dene.";
  }
}
