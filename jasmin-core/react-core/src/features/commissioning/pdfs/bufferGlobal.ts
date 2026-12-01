import { Buffer } from "buffer";

// @react-pdf/renderer's image loader reaches for Node's ``Buffer`` when it
// fetches an image, such as the farm's logo. The browser has none, so the
// polyfill becomes the global.
const globalScope = globalThis as typeof globalThis & {
  Buffer?: typeof Buffer;
};
if (typeof globalScope.Buffer === "undefined") {
  globalScope.Buffer = Buffer;
}
