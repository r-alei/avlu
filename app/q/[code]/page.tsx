import { notFound } from "next/navigation";
import Customer from "../../ui/customer";
import { publicContext } from "../../lib/tenancy";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{code:string}>}){const {code}=await params;let context;try{context=await publicContext({qrCode:code});}catch{notFound();}return <Customer initialCafe={context.cafe} initialQr={code} initialTable={context.tableNumber}/>;}
