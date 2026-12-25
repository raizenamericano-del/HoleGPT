import { AuthScreen } from "@/components/AuthScreen";
import { ChatApp } from "@/components/ChatApp";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  return user ? <ChatApp initialUser={user} /> : <AuthScreen />;
}
