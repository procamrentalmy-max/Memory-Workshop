import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Studio login", robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 pb-16 pt-10 sm:px-6">
      <p className="font-hand text-2xl text-accent">studio team</p>
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Admin login</h1>
      <div className="mt-6 rounded-2xl bg-card p-6 shadow-sm">
        <Suspense><AdminLoginForm /></Suspense>
      </div>
      <p className="mt-3 text-xs text-ink-soft">For the studio team only. Customers log in on their own page.</p>
    </div>
  );
}
