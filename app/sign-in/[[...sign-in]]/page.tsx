import { SignIn } from "@clerk/nextjs";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";
export default function SignInPage() {
  return <AuthScreen><SignIn appearance={authAppearance} /></AuthScreen>;
}
