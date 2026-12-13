import { brandIcon } from "@/lib/brand-icon";

const SIZES: Record<string, { px: number; maskable?: boolean }> = {
  "192.png": { px: 192 },
  "512.png": { px: 512 },
  "maskable-512.png": { px: 512, maskable: true },
};

export const dynamic = "force-static";
export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const spec = SIZES[(await params).size];
  if (!spec) return new Response("Not found", { status: 404 });
  return brandIcon(spec.px, { maskable: spec.maskable });
}
