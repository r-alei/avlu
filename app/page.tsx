import { notFound } from "next/navigation";
import Customer from "./ui/customer";
import { publicContext } from "./lib/tenancy";
export const dynamic="force-dynamic";
export default async function Home({searchParams}:{searchParams:Promise<{qr?:string}>}){const {qr}=await searchParams;let context;try{context=await publicContext({qrCode:qr});}catch{notFound();}return <Customer initialCafe={context.cafe} initialQr={qr||null} initialTable={context.tableNumber}/>;}
