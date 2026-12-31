import { Suspense } from "react";
import LeadDetailPage from "./detail";

export function generateStaticParams() {
  return [{ id: "view" }];
}

export default function Page() {
  return (
    <Suspense fallback={<p>Loading lead…</p>}>
      <LeadDetailPage />
    </Suspense>
  );
}
