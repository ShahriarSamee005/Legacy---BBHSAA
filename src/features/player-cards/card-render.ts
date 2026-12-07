import "server-only";

import type { Browser } from "playwright-core";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// The shared card images (prd.md P6, P7; teckstack.md 7; schema.md 8; step 4.5):
//   story  1080 × 1920 PNG, og  1200 × 630 PNG, both screenshots of /card-render/[personId].
// Cached in the generated-cards bucket as {person_id}/{card_version}-{kind}.png. The first
// request for a version renders BOTH in one browser launch, uploads them, and deletes that
// person's other files (1 GB Free-plan storage); later requests read the cache. card_version is
// bumped by the database whenever the card changes (name, photo, team, position, a finished or
// reopened match), so an old image is never served for a new card.

export type CardImageKind = "story" | "og";

const BUCKET = "generated-cards";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIZES = {
  story: { width: 1080, height: 1920 },
  og: { width: 1200, height: 630 },
} as const;

/** The person's current card_version, or null (unknown, deleted or no football ID). */
async function cardVersion(personId: string): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("football_profiles")
    .select("card_version")
    .eq("person_id", personId)
    .maybeSingle();
  if (error) throw new Error(`Couldn't read the card version: ${error.message}`);
  return data?.card_version ?? null;
}

const pathFor = (personId: string, version: number, kind: CardImageKind) =>
  `${personId}/${version}-${kind}.png`;

/** Chromium: @sparticuz/chromium's binary on Vercel, playwright-core's own one locally. */
async function launchBrowser(): Promise<Browser> {
  const { chromium } = await import("playwright-core");
  if (process.env.VERCEL) {
    const { default: lambdaChromium } = await import("@sparticuz/chromium");
    return chromium.launch({
      args: lambdaChromium.args,
      executablePath: await lambdaChromium.executablePath(),
      headless: true,
    });
  }
  return chromium.launch({ headless: true });
}

/** Screenshots both layouts in one browser launch. */
async function renderImages(
  personId: string,
  origin: string,
): Promise<Record<CardImageKind, Buffer>> {
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({
      viewport: SIZES.story,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const shoot = async (kind: CardImageKind) => {
      await page.setViewportSize(SIZES[kind]);
      const url = `${origin}/card-render/${personId}${kind === "og" ? "?format=og" : ""}`;
      const response = await page.goto(url, { waitUntil: "load" });
      if (!response?.ok()) throw new Error(`The card page answered ${response?.status()}.`);
      // `next dev` draws its indicator on every page; production has none
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      // design.md 8.9: fonts loaded and every image decoded before the screenshot
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images).map((image) =>
            image.complete ? Promise.resolve() : image.decode().catch(() => undefined),
          ),
        );
      });
      return page.locator("#card-render").screenshot({ type: "png", animations: "disabled" });
    };
    const story = await shoot("story");
    const og = await shoot("og");
    return { story, og };
  } finally {
    await browser.close();
  }
}

/** Renders and caches a version once per server instance, even if both images are asked at once. */
const inflight = new Map<string, Promise<Record<CardImageKind, Buffer>>>();

async function renderAndCache(
  personId: string,
  version: number,
  origin: string,
): Promise<Record<CardImageKind, Buffer>> {
  const images = await renderImages(personId, origin);
  const storage = createAdminClient().storage.from(BUCKET);
  for (const kind of ["story", "og"] as const) {
    const { error } = await storage.upload(pathFor(personId, version, kind), images[kind], {
      contentType: "image/png",
      cacheControl: "31536000",
      upsert: true,
    });
    if (error) throw new Error(`Couldn't save the card image: ${error.message}`);
  }
  // Older versions of this person's card go (schema.md 8).
  const { data: files } = await storage.list(personId, { limit: 100 });
  const stale = (files ?? [])
    .map((file) => file.name)
    .filter((name) => !name.startsWith(`${version}-`))
    .map((name) => `${personId}/${name}`);
  if (stale.length) await storage.remove(stale);
  return images;
}

/**
 * The PNG for a person's current card, from the cache or freshly rendered; null when the person
 * has no public card. `origin` is the site the render page is opened on (the request's origin).
 */
export async function getCardImage(
  personId: string,
  kind: CardImageKind,
  origin: string,
): Promise<Buffer | null> {
  if (!UUID.test(personId)) return null;
  const version = await cardVersion(personId);
  if (version === null) return null;

  const storage = createAdminClient().storage.from(BUCKET);
  const cached = await storage.download(pathFor(personId, version, kind));
  if (cached.data) return Buffer.from(await cached.data.arrayBuffer());

  const key = `${personId}:${version}`;
  let job = inflight.get(key);
  if (!job) {
    job = renderAndCache(personId, version, origin).finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  return (await job)[kind];
}
