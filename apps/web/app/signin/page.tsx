import { AuthForm } from "@/modules/auth/AuthForm";

export const metadata = { title: "Sign in | CollabDraw" };

export default function SignInPage() {
  return <AuthForm mode="signin" />;
}
