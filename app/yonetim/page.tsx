import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "../lib/tenancy";
import Platform from "../ui/platform";
export const dynamic="force-dynamic";
// Anonymous visitors and signed-in non-admins see the regular 404; the admin signs in at /giris?return_to=/yonetim.
export default async function Page(){try{await requirePlatformAdmin();}catch{notFound();}return <Platform/>;}
