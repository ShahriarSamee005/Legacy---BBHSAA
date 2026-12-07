import { getCardImage } from "@/features/player-cards/card-render";

// GET /api/card/[personId]/story.png (appflow.md 1; teckstack.md 7; step 4.5): the 1080 × 1920 story PNG of
// the person's current card, from the generated-cards cache or rendered on the first request for
// this card_version. Node runtime (Chromium); 404 when the person has no public card.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(request: Request, ctx: RouteContext<"/api/card/[personId]/story.png">) {
  const { personId } = await ctx.params;
  try {
    const png = await getCardImage(personId, "story", new URL(request.url).origin);
    if (!png) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (error) {
    console.error("Card image failed", error);
    return new Response("Couldn't make the card image", { status: 500 });
  }
}
