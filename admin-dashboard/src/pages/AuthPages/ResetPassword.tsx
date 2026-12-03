import { Navigate, useSearchParams } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta";
import AuthLayout from "./AuthPageLayout";
import ResetPasswordForm from "../../components/auth/ResetPasswordForm";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";

  if (!token) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <>
      <PageMeta
        title="Reset Password | Admin Dashboard"
        description="Set a new password for your admin account"
      />
      <AuthLayout>
        <ResetPasswordForm token={token} />
      </AuthLayout>
    </>
  );
}
