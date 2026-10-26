import { getChatGPTUser } from "../chatgpt-auth";
import Invite from "../ui/invite";
export const dynamic="force-dynamic";
export default async function Page(){const user=await getChatGPTUser();return <Invite email={user?.email||null}/>;}
