"use client";

import { useState } from "react";
import { Flame } from "lucide-react";
import SignInForm from "@/components/sign-in-form";
import SignUpForm from "@/components/sign-up-form";

export default function LoginPage() {
  const [showSignIn, setShowSignIn] = useState(true);

  return (
    <div className="bg-background flex min-h-screen flex-col items-center justify-center p-4">
      {/* Brand */}
      <div className="mb-8 flex flex-col items-center gap-2">
        <div className="bg-primary flex size-12 items-center justify-center rounded-none">
          <Flame className="text-primary-foreground size-6" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">CloudKitchen</h1>
        <p className="text-muted-foreground text-xs">Operations Management System</p>
      </div>

      {/* Auth Form */}
      <div className="w-full max-w-sm">
        {showSignIn ? (
          <SignInForm onSwitchToSignUp={() => setShowSignIn(false)} />
        ) : (
          <SignUpForm onSwitchToSignIn={() => setShowSignIn(true)} />
        )}
      </div>
    </div>
  );
}
