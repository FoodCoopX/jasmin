import { afterEach, describe, expect, it, vi } from "vitest";

import { pdfImageDataUrl, pdfImageSource } from "../pdfImage";

const respondWith = (blob: Blob) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ blob: async () => blob })),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("pdfImageSource", () => {
  it.each([
    "https://farm.test/media/logos/a1b2.png",
    "https://farm.test/media/logos/a1b2.jpg?st=token",
    "https://farm.test/media/logos/a1b2.JPEG",
    "data:image/png;base64,AAA",
    "data:image/jpeg;base64,AAA",
  ])("hands the renderer %s as it is", (url) => {
    expect(pdfImageSource(url)).toBe(url);
  });

  it.each([
    "https://farm.test/media/logos/a1b2.webp",
    "https://farm.test/media/logos/a1b2.gif?st=token",
  ])("redraws %s when the document renders", async (url) => {
    respondWith(new Blob(["png"], { type: "image/png" }));

    const source = pdfImageSource(url);

    expect(typeof source).toBe("function");
    await expect((source as () => Promise<string>)()).resolves.toMatch(
      /^data:image\/png;base64,/,
    );
  });
});

describe("pdfImageDataUrl", () => {
  it("reads a PNG as it is", async () => {
    respondWith(new Blob(["png"], { type: "image/png" }));

    await expect(pdfImageDataUrl("https://farm.test/logo.png")).resolves.toBe(
      `data:image/png;base64,${btoa("png")}`,
    );
  });

  it("redraws a WebP as a PNG of the same size", async () => {
    respondWith(new Blob(["webp"], { type: "image/webp" }));
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 300, height: 100, close })),
    );
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    const toDataURL = vi
      .spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/png;base64,REDRAWN");

    await expect(
      pdfImageDataUrl("https://farm.test/logo.webp"),
    ).resolves.toBe("data:image/png;base64,REDRAWN");
    expect(toDataURL).toHaveBeenCalledWith("image/png");
    expect(toDataURL.mock.contexts[0]).toMatchObject({
      width: 300,
      height: 100,
    });
    expect(drawImage).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalled();
  });

  it("gives up on a picture it can't load, so the document prints without it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(pdfImageDataUrl("https://farm.test/logo.webp")).resolves.toBe(
      null,
    );
  });
});
