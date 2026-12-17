import { SignUp } from "@clerk/nextjs";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";

export default function SignUpPage() {
  return <AuthScreen><SignUp appearance={authAppearance} /></AuthScreen>;
}
