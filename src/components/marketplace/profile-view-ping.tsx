"use client";

import { useEffect } from "react";

export function ProfileViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    void fetch("/api/marketplace/metric", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, type: "view" }),
      keepalive: true,
    });
  }, [slug]);

  return null;
}
