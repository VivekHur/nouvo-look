import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/server/rate-limit";

describe("rate limiter", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    const rl = createRateLimiter({ limit: 3, windowMs: 1000 });
    const t = 1_000_000;
    expect(rl.hit("k", t).allowed).toBe(true);
    expect(rl.hit("k", t).allowed).toBe(true);
    expect(rl.hit("k", t).allowed).toBe(true);
    const blocked = rl.hit("k", t + 100);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(rl.hit("k", t + 1001).allowed).toBe(true);
  });

  it("tracks keys separately and can be reset", () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(rl.hit("a").allowed).toBe(true);
    expect(rl.hit("b").allowed).toBe(true);
    expect(rl.hit("a").allowed).toBe(false);
    rl.reset("a");
    expect(rl.hit("a").allowed).toBe(true);
  });
});
