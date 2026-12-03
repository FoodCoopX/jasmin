/**
 * Pictures for the PDFs. The PDF renderer reads only PNG and JPEG pictures and
 * drops any other with no more than a console warning, but a farm's logo can
 * also be a WebP or a GIF (the upload takes both), so those are redrawn as PNG
 * in the browser first.
 */

// A picture the renderer reads as it is, told by its data-URL type or by its
// file extension: an upload is stored under the extension of its format.
const READABLE = /^data:image\/(png|jpe?g)[;,]|\.(png|jpe?g)([?#]|$)/i;

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

/** The picture at ``url`` as a data URL the PDF renderer reads: as it is when
 *  it's a PNG or JPEG, else redrawn as a PNG. Null when it can't be loaded. */
export async function pdfImageDataUrl(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    if (blob.type === "image/png" || blob.type === "image/jpeg") {
      return await readAsDataUrl(blob);
    }
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas.toDataURL("image/png");
  } catch (err) {
    // The document is still valid without the picture, so it renders without.
    console.warn("Failed to load a picture for the PDF:", err);
    return null;
  }
}

/** An Image ``src`` for the picture at ``url``: the URL itself where the
 *  renderer reads it, else a PNG redrawn when the document renders. */
export const pdfImageSource = (
  url: string,
): string | (() => Promise<string>) =>
  READABLE.test(url)
    ? url
    : async () => (await pdfImageDataUrl(url)) ?? url;
