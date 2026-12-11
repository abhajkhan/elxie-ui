import { SignUp } from "@clerk/nextjs";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";
export default function SignUpPage() {
  return <AuthScreen description="Create an account to save your progress and explore ELXIE."><SignUp appearance={authAppearance} /></AuthScreen>;
}
