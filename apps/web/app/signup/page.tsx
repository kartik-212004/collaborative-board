import { AuthForm } from "@/modules/auth/AuthForm";

export const metadata = { title: "Create an account | CollabDraw" };

export default function SignUpPage() {
  return <AuthForm mode="signup" />;
}
