import { describe, expect, it } from "vitest";
import qrcode from "qrcode-generator";
import { CATALOG } from "./catalog";
import { HATS } from "./hats";
import { SETS } from "./sets";
import { newBaby } from "./babies";
import { freshSave, parseSave, type Save } from "./save";
import { combineSaves, decodeSave, encodeSave, findCode, moveLink } from "./move";

/** Every squishy, named, every hat, three babies: the biggest save a kid can have. */
function fullSave(): Save {
  const s = freshSave();
  CATALOG.forEach((d, i) => (s.owned[d.id] = { got: 1_760_000_000_000 + i * 86_400_000, mood: "bouncy", name: `Squishy ${i}`, hat: HATS[i % HATS.length].id }));
  s.hats = HATS.map((h) => h.id);
  s.sets = SETS.map((x) => x.id);
  s.active = CATALOG[0].id;
  s.team = CATALOG.slice(1, 4).map((d) => d.id);
  s.babies = [0, 1, 2].map((i) => ({ ...newBaby(CATALOG[i].id, 1_760_000_000_000 + i), name: `Baby ${i}` }));
  s.stars = 400;
  s.boxes = 3;
  s.tutorial = "done";
  return parseSave(JSON.stringify(s));
}

describe("move to a new phone", () => {
  it("round trips a full collection through a code", async () => {
    const s = fullSave();
    const code = await encodeSave(s);
    expect(code.startsWith("a2")).toBe(true);
    // Mud doesn't travel: squishies arrive on the new phone fresh from a bath.
    const before = Date.now();
    const back = (await decodeSave(code))!;
    for (const o of Object.values(back.owned)) expect(o.washed).toBeGreaterThanOrEqual(before);
    for (const o of [...Object.values(back.owned), ...Object.values(s.owned)]) delete o.washed;
    expect(back).toEqual(s);
  });

  it("still reads codes made before squishies were packed as rows", async () => {
    const s = fullSave();
    const { giftsGot, giftsSent, inbox, ...rest } = s;
    void [giftsGot, giftsSent, inbox];
    const deflated = new Response(new Blob([JSON.stringify(rest)]).stream().pipeThrough(new CompressionStream("deflate-raw")));
    const bytes = new Uint8Array(await deflated.arrayBuffer());
    const old = "a1" + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(findCode(`#move=${old}`)).toBe(old);
    expect(await decodeSave(old)).toEqual(s);
  });

  it("makes a link short enough for one QR code a phone camera can read", async () => {
    const link = moveLink(await encodeSave(fullSave()), { origin: "https://squishy-closet.vercel.app", pathname: "/" }, "", false);
    const qr = qrcode(0, "L");
    qr.addData(link);
    qr.make();
    // Version 40 is 177 modules; stay well under it so the code shows big enough on a phone screen.
    console.log(`move link ${link.length} chars, QR ${qr.getModuleCount()} modules`);
    expect(qr.getModuleCount()).toBeLessThanOrEqual(141);
  });

  it("finds the code in a link or pasted text, and refuses anything else", async () => {
    const code = await encodeSave(fullSave());
    expect(findCode(`https://trueaigaming.com/play.html?id=squishy-closet#move=${code}`)).toBe(code);
    expect(findCode(`  ${code}\n`)).toBe(code);
    expect(findCode("hello")).toBeNull();
    expect(await decodeSave("a1!!!!notbase64")).toBeNull();
    expect(await decodeSave("a0" + btoa("[1,2]"))).toBeNull();
    expect(await decodeSave("zz" + code.slice(2))).toBeNull();
  });

  it("cleans a code like any save: unknown squishies and bad names go", async () => {
    const evil = { v: 4, owned: { "not-real": { got: 1 }, [CATALOG[0].id]: { got: 2, name: "<img src=x>Bob" } } };
    const code = "a0" + btoa(JSON.stringify(evil)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const s = await decodeSave(code);
    expect(Object.keys(s!.owned)).toEqual([CATALOG[0].id]);
    expect(s!.owned[CATALOG[0].id].name).toBe("img src=xBob");
  });

  it("only adds when bringing squishies in, and twice adds nothing more", () => {
    const mine = freshSave();
    mine.owned[CATALOG[0].id] = { got: 1, mood: "shy", name: "Mine" };
    mine.active = CATALOG[0].id;
    mine.stars = 50;
    mine.hats = [HATS[0].id];
    const other = fullSave();
    const { save, added } = combineSaves(mine, other);
    expect(added).toBe(CATALOG.length - 1);
    expect(save.owned[CATALOG[0].id].name).toBe("Mine");
    expect(save.active).toBe(CATALOG[0].id);
    expect(save.stars).toBe(400);
    expect(save.hats.length).toBe(HATS.length);
    expect(save.babies.length).toBe(3);
    const again = combineSaves(save, other);
    expect(again.added).toBe(0);
    expect(again.save).toEqual(save);
  });

  it("a new phone with nothing takes the whole collection, held squishy and team", () => {
    const other = fullSave();
    const { save } = combineSaves(freshSave(), other);
    expect(save.active).toBe(other.active);
    expect(save.team).toEqual(other.team);
    expect(Object.keys(save.owned).length).toBe(CATALOG.length);
  });

  it("links back to the play page only when framed by TrueAIGaming", () => {
    const here = { origin: "https://squishy-closet.vercel.app", pathname: "/" };
    expect(moveLink("a1abc", here, "https://trueaigaming.com/", true)).toBe("https://trueaigaming.com/play.html?id=squishy-closet#move=a1abc");
    expect(moveLink("a1abc", here, "https://evil.example/", true)).toBe("https://squishy-closet.vercel.app/#move=a1abc");
    expect(moveLink("a1abc", here, "https://trueaigaming.com/", false)).toBe("https://squishy-closet.vercel.app/#move=a1abc");
  });

  it("points links made in the iPhone app at the site's play page", () => {
    const app = { origin: "capacitor://localhost", pathname: "/" };
    expect(moveLink("a1abc", app, "", false)).toBe("https://trueaigaming.com/play.html?id=squishy-closet#move=a1abc");
  });
});

describe("copies of the same save never bring back what was spent", () => {
  /** One phone's save at two moments: `then` is an old copy (a stale mirror, or an old move link). */
  function timeline() {
    const then = fullSave();
    then.born = "phone-a";
    then.rev = 5;
    then.boxes = 3;
    then.cookies = 4;
    then.spookyBoxes = 2;
    then.inbox = [{ key: "g1", id: CATALOG[5].id, mood: "bouncy" }];
    const now = structuredClone(then);
    now.rev = 9;
    now.boxes = 0;
    now.cookies = 1;
    now.spookyBoxes = 0;
    now.inbox = [];
    now.babies = now.babies.slice(1);
    return { then: parseSave(JSON.stringify(then)), now: parseSave(JSON.stringify(now)) };
  }

  it("keeps the newer copy whichever side it is on", () => {
    const { then, now } = timeline();
    for (const merged of [combineSaves(now, then).save, combineSaves(then, now).save]) {
      expect(merged.boxes).toBe(0);
      expect(merged.cookies).toBe(1);
      expect(merged.spookyBoxes).toBe(0);
      expect(merged.inbox).toEqual([]);
      expect(merged.babies.length).toBe(now.babies.length);
      expect(merged.rev).toBe(9);
    }
  });

  it("gives a move link from another phone once, however often it is opened", () => {
    const { now: other } = timeline();
    other.boxes = 2;
    const mine = freshSave();
    mine.born = "phone-b";
    mine.rev = 1;
    const first = combineSaves(mine, other);
    expect(first.added).toBeGreaterThan(0);
    expect(first.save.boxes).toBe(2);
    // Spend the boxes, then open the same link again.
    const spent = first.save;
    spent.boxes = 0;
    const again = combineSaves(spent, other);
    expect(again.added).toBe(0);
    expect(again.save.boxes).toBe(0);
  });

  it("still combines two saves from before copies were numbered", () => {
    const a = fullSave();
    const b = freshSave();
    b.boxes = 4;
    expect(a.born).toBe("");
    expect(combineSaves(a, b).save.boxes).toBe(4);
  });
});
