import { getCurrentUser } from "../lib/auth";
import Invite from "../ui/invite";
export const dynamic="force-dynamic";
export default async function Page(){const user=await getCurrentUser();return <Invite email={user?.email||null}/>;}
