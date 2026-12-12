import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 font-display text-7xl font-bold gradient-text">404</p>
      <h1 className="mt-3 text-2xl font-semibold text-white">This page doesn't exist</h1>
      <p className="mt-2 text-slate-400">The link may be broken or the page may have been moved.</p>
      <Link to="/" className="mt-8">
        <Button>Back to home</Button>
      </Link>
    </div>
  );
}
