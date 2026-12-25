import Image from "next/image";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 h-24 w-24 overflow-hidden rounded-full bg-white p-1 shadow-lg ring-1 ring-slate-200 dark:ring-slate-700">
            <Image
              src="/logo.png"
              alt="Shree Patan Wada Gol Bhavsar Samaj, Ahmedabad"
              width={96}
              height={96}
              priority
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Monthly Scheme
          </h1>
          <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            શ્રી પાટણ વાડા ગોળ ભાવસાર સમાજ, અમદાવાદ
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Sign in with your admin account to manage collections and expenses
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <LoginForm />
        </div>

        <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
          Enter your Admin ID (or full email) and password to continue.
        </p>
      </div>
    </div>
  );
}
