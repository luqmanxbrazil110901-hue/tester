import { describe, expect, it } from "vitest";

import { normalizeLatestWindowPayload } from "@/lib/services/normalize-window";

describe("normalizeLatestWindowPayload", () => {
  it("extracts and dedupes wallets from nested item arrays", () => {
    const payload = {
      items: [
        { address: "0x1111111111111111111111111111111111111111" },
        { wallet: "0x1111111111111111111111111111111111111111" },
        { account: "0x2222222222222222222222222222222222222222" },
        { address: "not-a-wallet" },
      ],
      windowStartBlock: 11,
      windowEndBlock: 20,
    };

    const normalized = normalizeLatestWindowPayload(payload);

    expect(normalized.wallets).toEqual([
      "0x1111111111111111111111111111111111111111",
      "0x2222222222222222222222222222222222222222",
    ]);
    expect(normalized.windowLabel).toBe("Blocks 11-20");
    expect(normalized.windowStartBlock).toBe(11);
    expect(normalized.windowEndBlock).toBe(20);
  });

  it("supports raw arrays of wallet strings", () => {
    const normalized = normalizeLatestWindowPayload([
      "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    ]);

    expect(normalized.wallets).toHaveLength(2);
    expect(normalized.windowLabel).toBe("Latest unique window");
  });

  it("falls back to timestamp labels when block metadata is absent", () => {
    const normalized = normalizeLatestWindowPayload({
      wallets: ["0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],
      generatedAt: "2026-04-09T00:00:00.000Z",
    });

    expect(normalized.windowLabel).toContain("2026-04-09");
  });
});
