import AuthScreen from "../ui/auth-screen";
import { singleQueryValue } from "../lib/auth-form";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string | string[]; email?: string | string[]; verified?: string | string[]; reset?: string | string[] }> }) {
  const query = await searchParams, verified = singleQueryValue(query.verified) === "1", reset = singleQueryValue(query.reset) === "1";
  return <AuthScreen key={`${verified}:${reset}`} mode="login" returnTo={singleQueryValue(query.return_to)} email={singleQueryValue(query.email)} verified={verified} reset={reset}/>;
}
