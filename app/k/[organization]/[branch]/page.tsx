import { notFound } from "next/navigation";
import Customer from "../../../ui/customer";
import { slugContext } from "../../../lib/tenancy";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{organization:string;branch:string}>}){const p=await params;let cafe;try{cafe=await slugContext(p.organization,p.branch);}catch{notFound();}return <Customer initialCafe={cafe}/>;}
