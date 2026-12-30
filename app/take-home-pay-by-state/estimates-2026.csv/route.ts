import { studyCsv } from "@/lib/state-study";

export const dynamic = "force-static";

export function GET() {
  return new Response(studyCsv(), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
