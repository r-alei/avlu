import { getChatGPTUser, chatGPTSignInPath } from "../chatgpt-auth";
import { requireAdmin } from "../lib/server";
import Admin from "../ui/admin";
export const dynamic="force-dynamic";
export default async function Page(){
 const user=await getChatGPTUser();
 if(!user)return <main className="login-page"><div className="login-card"><span className="eyebrow">AVLU · İŞLETME</span><h1>İşletme girişi</h1><a className="primary full" href={chatGPTSignInPath("/isletme")} target="_top">ChatGPT ile giriş yap</a><a className="text-link" href="/">Müşteri ekranına dön</a></div></main>;
 try{await requireAdmin();}catch{return <main className="login-page"><div className="login-card"><h1>Bu şubeye erişemiyorsunuz.</h1><p>Yetkili işletme hesabıyla giriş yapın.</p><a className="primary full" href="/signout-with-chatgpt?return_to=/isletme" target="_top">Farklı hesapla giriş yap</a></div></main>;}
 return <Admin displayName={user.displayName}/>;
}
