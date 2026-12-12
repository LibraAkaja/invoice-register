import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export default async function Home() {
  const session = await getSession();
  if(!session) redirect("/login");

  return(
    <main className="p-6 space-y-3">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p>Signed in as {session.name} ({session.role})</p>
      <LogoutButton/>
    </main>
  );
}