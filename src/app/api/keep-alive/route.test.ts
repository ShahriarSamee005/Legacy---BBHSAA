import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The keep-alive route (plan.md 5.7): only Vercel Cron's secret gets through, and it reports a
// failed read as 500.

const limit = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ limit }) }) }),
}));

const { GET } = await import("./route");

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/keep-alive", {
      headers: authorization ? { authorization } : {},
    }),
  );

describe("GET /api/keep-alive", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "s3cret-value");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    limit.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses a missing or wrong secret without touching the database", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer nope")).status).toBe(401);
    expect(limit).not.toHaveBeenCalled();
  });

  it("refuses everyone when CRON_SECRET isn't set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
  });

  it("runs one read with the right secret", async () => {
    limit.mockResolvedValue({ data: [], error: null });
    const response = await call("Bearer s3cret-value");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true });
    expect(limit).toHaveBeenCalledWith(1);
  });

  it("answers 500 when the read fails", async () => {
    limit.mockResolvedValue({ data: null, error: { message: "paused" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await call("Bearer s3cret-value")).status).toBe(500);
  });
});
