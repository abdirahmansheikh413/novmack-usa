import { describe, expect, it } from "vitest";
import { describeItem, isNetworkError, retryDelayMs, sortItems, type OutboxItem } from "@/lib/outbox";
import { installHelp } from "@/lib/pwa";

const item = (over: Partial<OutboxItem>): OutboxItem => ({
  id: "1",
  userId: "u",
  type: "report",
  createdAt: "2026-12-15T10:00:00.000Z",
  fields: {},
  files: [],
  attempts: 0,
  status: "waiting",
  ...over,
});

describe("outbox", () => {
  it("sends oldest first", () => {
    const items = [item({ id: "b", createdAt: "2026-12-15T11:00:00.000Z" }), item({ id: "a", createdAt: "2026-12-15T09:00:00.000Z" })];
    expect(sortItems(items).map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("tells a lost connection apart from the server saying no", () => {
    expect(isNetworkError(new Error("anything"), false)).toBe(true); // phone says it's offline
    expect(isNetworkError(new TypeError("Failed to fetch"), true)).toBe(true);
    expect(isNetworkError(new Error("Load failed"), true)).toBe(true); // Safari's wording
    expect(isNetworkError(new Error("NetworkError when attempting to fetch resource."), true)).toBe(true); // Firefox
    expect(isNetworkError(new Error("Invalid input"), true)).toBe(false);
    expect(isNetworkError(undefined, true)).toBe(false);
  });

  it("waits longer between each retry, up to five minutes", () => {
    expect(retryDelayMs(0)).toBe(10_000);
    expect(retryDelayMs(1)).toBe(10_000);
    expect(retryDelayMs(2)).toBe(20_000);
    expect(retryDelayMs(4)).toBe(80_000);
    expect(retryDelayMs(20)).toBe(300_000);
  });

  it("describes items for the waiting list", () => {
    expect(describeItem(item({ fields: { title: " Air leak " } }))).toBe("Air leak");
    expect(describeItem(item({ fields: {} }))).toBe("Problem report");
    expect(describeItem(item({ type: "receipt", fields: { merchant: "Fuel Stop", amount: "$1,084.2" } }))).toBe("Fuel Stop · $1084.20");
    expect(describeItem(item({ type: "receipt", fields: { merchant: "", amount: "x" } }))).toBe("Receipt");
  });
});

describe("install help", () => {
  const iphoneSafari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  it("shows the manual steps only in iPhone/iPad Safari", () => {
    expect(installHelp({ userAgent: iphoneSafari, maxTouchPoints: 5, standalone: false })).toBe("ios");
    const ipad = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    expect(installHelp({ userAgent: ipad, maxTouchPoints: 5, standalone: false })).toBe("ios");
    expect(installHelp({ userAgent: ipad, maxTouchPoints: 0, standalone: false })).toBe("prompt"); // a real Mac
    expect(installHelp({ userAgent: iphoneSafari.replace("Version/18.0", "CriOS/131.0"), maxTouchPoints: 5, standalone: false })).toBe("unsupported");
  });
  it("hides once installed", () => {
    expect(installHelp({ userAgent: iphoneSafari, maxTouchPoints: 5, standalone: true })).toBe("installed");
    expect(installHelp({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/131.0 Mobile", maxTouchPoints: 5, standalone: false })).toBe("prompt");
  });
});
