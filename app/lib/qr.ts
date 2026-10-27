import { db,randomToken } from "./server";
import type { Statement } from "./runtime";
export function qrStatements(branchId:string,count:number,now=Date.now(),firstCode=randomToken()){
 const rows=Array.from({length:count},(_,i)=>[i===0?firstCode:randomToken(),branchId,i+1,now]);const statements:Statement[]=[];
 for(let i=0;i<rows.length;i+=20){const chunk=rows.slice(i,i+20);statements.push(db().prepare(`INSERT OR IGNORE INTO qr_links (code,cafe_id,table_number,created_at) VALUES ${chunk.map(()=>"(?,?,?,?)").join(",")}`).bind(...chunk.flat()));}
 return statements;
}
