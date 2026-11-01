import { getCurrentUser } from "../lib/auth";
import { signedUser,accessibleBranches,isPlatformAdmin } from "../lib/tenancy";
import { PLATFORM_PATH } from "../lib/platform-path";
import Admin from "../ui/admin";
import Account from "../ui/account";
import Onboarding from "../ui/onboarding";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{sube?:string}>}){
 const {sube}=await searchParams,user=await getCurrentUser();if(!user)return <Account title="İşletme girişi" returnTo={"/isletme"+(sube?"?sube="+encodeURIComponent(sube):"")}/>;
 await signedUser();const list=await accessibleBranches(user),platform=await isPlatformAdmin(user.userId);const cafe=sube?list.find(b=>b.id===sube):list[0];
 if(!cafe)return <Onboarding platformPath={platform?PLATFORM_PATH:null} hasBranches={list.length>0}/>;
 return <Admin key={cafe.id} displayName={user.displayName} cafe={cafe} branches={list} platformPath={platform?PLATFORM_PATH:null}/>;
}
