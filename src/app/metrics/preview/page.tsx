import { redirect } from "next/navigation";

export default function LegacyMetrics() {
  redirect("/usage/preview");
}
