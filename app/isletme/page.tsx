import { getCurrentUser } from "../lib/auth";
import { signOutPath } from "../lib/auth-links";
import { signedUser,accessibleBranches,isPlatformAdmin } from "../lib/tenancy";
import { PLATFORM_PATH } from "../lib/platform-path";
import Admin from "../ui/admin";
import Account from "../ui/account";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{sube?:string}>}){
 const {sube}=await searchParams,user=await getCurrentUser();if(!user)return <Account title="İşletme girişi" returnTo={"/isletme"+(sube?"?sube="+encodeURIComponent(sube):"")}/>;
 await signedUser();const list=await accessibleBranches(user),platform=await isPlatformAdmin(user.userId);const cafe=sube?list.find(b=>b.id===sube):list[0];
 if(!cafe)return <main className="login-page"><div className="login-card"><h1>{list.length?"Bu şubeye erişiminiz yok.":"Henüz bir ekibe bağlı değilsiniz."}</h1><p>Davet bağlantınızla katılabilirsiniz.</p>{platform&&<a className="primary full" href={PLATFORM_PATH}>Platform yönetimi</a>}{list.length>0&&<a className="text-link" href="/isletme">Şubelerime dön</a>}<a className="text-link" href={signOutPath("/isletme")} target="_top">Farklı hesap kullan</a></div></main>;
 return <Admin key={cafe.id} displayName={user.displayName} cafe={cafe} branches={list} platformPath={platform?PLATFORM_PATH:null}/>;
}
