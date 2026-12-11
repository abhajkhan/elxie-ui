import { SignIn } from "@clerk/nextjs";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";
export default function SignInPage() {
  return <AuthScreen description="Sign in to play with your robot."><SignIn appearance={authAppearance} /></AuthScreen>;
}
