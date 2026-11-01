import Pricing from "../ui/pricing";
import { getCurrentUser } from "../lib/auth";
export const dynamic="force-dynamic";
export default async function Page(){const user=await getCurrentUser();return <Pricing signedIn={Boolean(user)}/>;}
