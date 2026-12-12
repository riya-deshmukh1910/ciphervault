import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FlaskConical, Mail } from "lucide-react";
import AuthLayout from "@/layouts/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input, PasswordInput } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { useAuth } from "@/context/AuthContext";
import { UI_PREVIEW_ENABLED } from "@/services/api";
import { getErrorMessage } from "@/utils/errors";

export default function Login() {
  const { login, enterPreview } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your CipherVault account."
      footer={
        <>
          New to CipherVault?{" "}
          <Link to="/register" className="font-medium text-brand-300 hover:text-brand-200">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Input
          id="email"
          type="email"
          label="Email"
          autoComplete="email"
          placeholder="you@example.com"
          leading={<Mail className="h-4 w-4" />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordInput
          id="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" loading={loading} className="w-full">
          Sign in
        </Button>
      </form>

      {UI_PREVIEW_ENABLED && (
        <div className="mt-6 border-t border-brand-200 pt-5">
          <p className="mb-3 text-xs text-slate-600">
            Phase 1 only: the backend isn't built yet, so you can open the interface in preview mode.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            icon={<FlaskConical className="h-4 w-4" />}
            onClick={() => {
              enterPreview();
              navigate("/dashboard", { replace: true });
            }}
          >
            Continue in UI preview mode
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}
