import AuthScreen from "../ui/auth-screen";
import { singleQueryValue } from "../lib/auth-form";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string | string[]; email?: string | string[]; sent?: string | string[] }> }) {
  const query = await searchParams;
  return <AuthScreen mode="verify" returnTo={singleQueryValue(query.return_to)} email={singleQueryValue(query.email)} sent={singleQueryValue(query.sent) === "1"}/>;
}
