import Link from "next/link";
import { getTool, isReleased } from "@/lib/site";

// Keep the sentence readable even when building before the linked tool launches.
export default function ToolLink({ slug, children }: { slug: string; children: string }) {
  const tool = getTool(slug);
  if (!tool) throw new Error(`Unknown calculator: ${slug}`);
  return isReleased(tool) ? <Link href={`/${slug}/`}>{children}</Link> : <>{children}</>;
}
