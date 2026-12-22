// dev-main shim: mirrors @clerk/nextjs exports used by the app.
// On `main`, this file is simply:
//   export { ClerkProvider, SignIn, SignUp, UserButton, useAuth, useClerk, useSession, useUser } from "@clerk/nextjs";
export {
  ClerkProvider,
  SignIn,
  SignUp,
  UserButton,
  useAuth,
  useClerk,
  useSession,
  useUser,
} from "./dev/DevAuthClient";
