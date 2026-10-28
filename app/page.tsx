import { notFound } from "next/navigation";
import Customer from "./ui/customer";
import Landing from "./ui/landing";
import { getCurrentUser } from "./lib/auth";
import { publicContext } from "./lib/tenancy";
export const dynamic="force-dynamic";
export default async function Home({searchParams}:{searchParams:Promise<{qr?:string}>}){const {qr}=await searchParams;if(typeof qr==="string"&&qr.length>0){let context;try{context=await publicContext({qrCode:qr});}catch{notFound();}return <Customer initialCafe={context.cafe} initialQr={qr} initialTable={context.tableNumber}/>;}const user=await getCurrentUser();return <Landing signedIn={Boolean(user)}/>;}
