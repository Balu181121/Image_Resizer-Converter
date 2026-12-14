"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export default function AdSlot({
  client,
  slot,
}: {
  client?: string;
  slot?: string;
}) {
  useEffect(() => {
    if (!client || !slot) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* AdSense can reject an empty or previously initialized slot. */
    }
  }, [client, slot]);

  if (!client?.startsWith("ca-pub-") || !slot || slot.includes("your-"))
    return null;

  return (
    <aside className="ad-slot" aria-label="Advertisement">
      <span>ADVERTISEMENT</span>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
