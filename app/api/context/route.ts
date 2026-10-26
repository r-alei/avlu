import { CAFE, AppError } from "../../lib/domain";
import { db, failure, json } from "../../lib/server";
export async function GET(request:Request){try{
 const code=new URL(request.url).searchParams.get("qr");let tableNumber:number|null=null;
 if(code){const row=await db().prepare("SELECT table_number FROM qr_links WHERE code=? AND cafe_id=?").bind(code,CAFE.id).first<{table_number:number}>();if(!row)throw new AppError("Bu QR bağlantısı geçerli değil. İşletmeden güncel kodu isteyin.",404);tableNumber=row.table_number;}
 return json({cafe:CAFE,tableNumber});
}catch(e){return failure(e);}}
