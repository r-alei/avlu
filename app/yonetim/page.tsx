import { getChatGPTUser } from "../chatgpt-auth";
import { requirePlatformAdmin } from "../lib/tenancy";
import Platform from "../ui/platform";
import Account from "../ui/account";
export const dynamic="force-dynamic";
export default async function Page(){const user=await getChatGPTUser();if(!user)return <Account title="Platform yönetimi" returnTo="/yonetim"/>;try{await requirePlatformAdmin();}catch{return <main className="login-page"><section className="login-card"><h1>Bu alana erişiminiz yok.</h1><a className="primary full" href="/isletme">İşletme paneline dön</a></section></main>;}return <Platform/>;}
