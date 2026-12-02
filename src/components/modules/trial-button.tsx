"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TrialButton({ code, days }: { code: string; days: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function startTrial() {
    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/modules/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(result.message ?? "Não foi possível iniciar o teste.");
        return;
      }
      router.refresh();
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <Button disabled={isSubmitting} onClick={startTrial} size="small" type="button">
        {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Experimentar por {days} dias {!isSubmitting ? <ArrowRight className="size-4" /> : null}
      </Button>
      {error ? <p className="mt-2 max-w-64 text-xs text-red-700" role="alert">{error}</p> : null}
    </div>
  );
}
