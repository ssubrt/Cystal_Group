import { LockKeyhole } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { Brand } from "@/components/brand";
import { LoadingState } from "@/components/workspace";
import { dashboardFor, getUser } from "@/lib/session";

const publicDemoCode = "testing";

async function SignIn() {
  const user = await getUser();
  if (user) redirect(dashboardFor(user.role));
  const accessCode = process.env.DEMO_ACCESS_CODE;

  return (
    <main className="login">
      <div className="login-photo" aria-hidden="true">
        <div className="photo-caption">
          <span>CRYSTAL GROUP</span>
          <p>Cold chain<br />operations</p>
        </div>
      </div>
      <section className="login-main" aria-labelledby="login-title">
        <Brand />
        <div className="login-content">
          <h1 id="login-title">Monthly check-ins</h1>
          <p className="page-description">Sign in to write a team review or see your own feedback.</p>
          <LoginForm
            protectedDemo={Boolean(accessCode)}
            publicAccessCode={accessCode === publicDemoCode ? publicDemoCode : undefined}
          />
        </div>
        <footer className="login-footer"><LockKeyhole size={14} aria-hidden="true" /> Internal workspace · Demo accounts</footer>
      </section>
    </main>
  );
}

export default function Page() {
  return <Suspense fallback={<LoadingState />}><SignIn /></Suspense>;
}
