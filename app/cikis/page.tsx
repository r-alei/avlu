import AuthScreen from "../ui/auth-screen";
import { singleQueryValue } from "../lib/auth-form";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string | string[] }> }) {
  const query = await searchParams;
  return <AuthScreen mode="logout" returnTo={singleQueryValue(query.return_to)}/>;
}
