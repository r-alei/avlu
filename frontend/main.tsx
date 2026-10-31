import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Landing from "../app/ui/landing";
import Customer from "../app/ui/customer";
import Tracking from "../app/ui/tracking";
import AuthScreen from "../app/ui/auth-screen";
import Invite from "../app/ui/invite";
import Admin from "../app/ui/admin";
import Account from "../app/ui/account";
import Platform from "../app/ui/platform";
import { signOutPath } from "../app/lib/auth-links";
import type { BranchAccess, CafeContext } from "../app/lib/domain";
import "../app/globals.css";
import "../app/sky.css";
import "../app/feedback.css";
import "../app/status.css";
import "../app/inbox.css";
import "../app/home.css";
import "../app/console.css";

type Bootstrap = { user: { id: string; name: string; email: string; emailVerified: boolean } | null; branches: BranchAccess[]; platformPath: string | null };
type PageData = { page?: string; bootstrap?: Bootstrap; context?: { cafe: CafeContext; tableNumber: number }; qr?: string };
const element = document.getElementById("avlu-page-data");
const initial: PageData = element ? JSON.parse(element.textContent || "{}") : {};
const query = new URLSearchParams(location.search);
function single(key: string) { const values = query.getAll(key); return values.length === 1 ? values[0] : undefined; }

function App() {
  const [data, setData] = useState<PageData>(initial);
  const [error, setError] = useState("");
  const path = location.pathname;
  const authMode = ({ "/giris": "login", "/kayit": "register", "/eposta-dogrulama": "verify", "/parola-sifirla": "reset", "/cikis": "logout" } as const)[path as "/giris"];
  const qr = data.qr || (path.startsWith("/q/") ? path.slice(3) : single("qr"));
  const needsBootstrap = !authMode && path !== "/takip";
  useEffect(() => {
    if (data.bootstrap || !needsBootstrap) return;
    let active = true;
    void (async () => {
      const response = await fetch("/api/bootstrap", { cache: "no-store" });
      if (!response.ok) throw new Error("Sayfa yüklenemedi.");
      const bootstrap: Bootstrap = await response.json();
      let context = data.context;
      if (qr && !context) {
        const response = await fetch("/api/context?qr=" + encodeURIComponent(qr), { cache: "no-store" });
        if (!response.ok) throw new Error("QR bağlantısı geçersiz.");
        context = await response.json();
      }
      if (active) setData({ bootstrap, context, qr });
    })().catch(error => { if (active) setError(error instanceof Error ? error.message : "Sayfa yüklenemedi."); });
    return () => { active = false; };
  }, [data.bootstrap, data.context, needsBootstrap, qr]);
  if (authMode) return <AuthScreen mode={authMode} returnTo={single("return_to")} email={single("email")} verified={single("verified") === "1"} reset={single("reset") === "1"} sent={single("sent") === "1"} resetToken={single("token")} resetError={Boolean(single("error"))} />;
  if (path === "/takip") return <Tracking />;
  if (error) return <main className="login-page"><p role="alert">{error}</p></main>;
  if (qr && data.context) return <Customer initialCafe={data.context.cafe} initialQr={qr} initialTable={data.context.tableNumber} />;
  const bootstrap = data.bootstrap;
  if (!bootstrap) return <main className="login-page"><p role="status">Yükleniyor…</p></main>;
  const user = bootstrap.user?.emailVerified ? bootstrap.user : null;
  if (path === "/") return <Landing signedIn={Boolean(user)} />;
  if (path === "/davet") return <Invite email={user?.email || null} />;
  if (path === "/isletme") {
    if (!user) return <Account title="İşletme girişi" returnTo={"/isletme" + (single("sube") ? "?sube=" + encodeURIComponent(single("sube")!) : "")} />;
    const cafe = single("sube") ? bootstrap.branches.find(branch => branch.id === single("sube")) : bootstrap.branches[0];
    if (cafe) return <Admin key={cafe.id} displayName={user.name} cafe={cafe} branches={bootstrap.branches} platformPath={bootstrap.platformPath} />;
    return <main className="login-page"><div className="login-card"><h1>{bootstrap.branches.length ? "Bu şubeye erişiminiz yok." : "Henüz bir ekibe bağlı değilsiniz."}</h1><p>Davet bağlantınızla katılabilirsiniz.</p>{bootstrap.platformPath && <a className="primary full" href={bootstrap.platformPath}>Platform yönetimi</a>}{bootstrap.branches.length > 0 && <a className="text-link" href="/isletme">Şubelerime dön</a>}<a className="text-link" href={signOutPath("/isletme")}>Farklı hesap kullan</a></div></main>;
  }
  if (data.page === "platform" || (bootstrap.platformPath && path === bootstrap.platformPath)) return <Platform />;
  return <main className="login-page"><h1>Sayfa bulunamadı.</h1></main>;
}

createRoot(document.getElementById("root")!).render(<App />);
