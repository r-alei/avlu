import AuthScreen from "../ui/auth-screen";
import { singleQueryValue } from "../lib/auth-form";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string | string[]; email?: string | string[]; token?: string | string[]; error?: string | string[] }> }) {
  const query = await searchParams, token = singleQueryValue(query.token), error = singleQueryValue(query.error);
  return <AuthScreen key={`${token || ""}:${error || ""}`} mode="reset" returnTo={singleQueryValue(query.return_to)} email={singleQueryValue(query.email)} resetToken={token} resetError={Boolean(error)} />;
}
