import { Navigate, useLocation } from "react-router-dom";
import { saveReturnTo } from "@/lib/returnTo";

/** Sends a signed-out visitor to sign in and remembers the page they wanted. */
const SignInRedirect = () => {
  const { pathname, search } = useLocation();
  saveReturnTo(pathname + search);
  return <Navigate to="/signin" replace />;
};

export default SignInRedirect;
