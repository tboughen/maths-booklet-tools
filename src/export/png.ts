import { getExportMetrics, renderDiagramSvg } from "./svg";
import type { GraphView } from "../../packages/graph-core/src/types";
import type { DiagramDocumentV1 } from "../domain/types";
import { embedPortableFonts } from "./portable";

const PNG_SIGNATURE_LENGTH = 8;
const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
export const PRINT_DPI = 600;
export const PRINT_PIXELS_PER_METRE = 23622;

export interface PngMetadata {
  width: number;
  height: number;
  horizontalPixelsPerMetre: number | null;
  verticalPixelsPerMetre: number | null;
  densityUnit: number | null;
}

export interface PngRasterSize {
  width: number;
  height: number;
}

function writeUint32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function makeDensityChunk(pixelsPerMetre: number): Uint8Array {
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  writeUint32(chunk, 0, 9);
  chunk.set(new TextEncoder().encode("pHYs"), 4);
  writeUint32(chunk, 8, pixelsPerMetre);
  writeUint32(chunk, 12, pixelsPerMetre);
  chunk[16] = 1;
  writeUint32(chunk, 17, crc32(chunk.slice(4, 17)));
  return chunk;
}

export async function setPngDensity(blob: Blob, pixelsPerMetre = PRINT_PIXELS_PER_METRE): Promise<Blob> {
  const source = new Uint8Array(await readBlobAsArrayBuffer(blob));
  const outputParts: Uint8Array[] = [source.slice(0, PNG_SIGNATURE_LENGTH)];
  let offset = PNG_SIGNATURE_LENGTH;
  let inserted = false;
  while (offset + 12 <= source.length) {
    const view = new DataView(source.buffer, source.byteOffset + offset);
    const length = view.getUint32(0);
    const end = offset + 12 + length;
    if (end > source.length) throw new Error("The generated PNG is invalid.");
    const type = new TextDecoder().decode(source.slice(offset + 4, offset + 8));
    if (type !== "pHYs") outputParts.push(source.slice(offset, end));
    if (type === "IHDR" && !inserted) {
      outputParts.push(makeDensityChunk(pixelsPerMetre));
      inserted = true;
    }
    offset = end;
    if (type === "IEND") break;
  }
  if (!inserted) throw new Error("The generated PNG is invalid.");
  return new Blob(outputParts, { type: "image/png" });
}

function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  const modernBlob = blob as Blob & { arrayBuffer?: () => Promise<ArrayBuffer> };
  if (typeof modernBlob.arrayBuffer === "function") return modernBlob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("The PNG could not be read."));
    reader.readAsArrayBuffer(blob);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The PNG could not be created.")), "image/png");
  });
}

export function getPngRasterSize(widthCm: number, heightCm: number, dpi = PRINT_DPI): PngRasterSize {
  return {
    width: Math.max(1, Math.round((widthCm / 2.54) * dpi)),
    height: Math.max(1, Math.round((heightCm / 2.54) * dpi)),
  };
}

export async function readPngMetadata(blob: Blob): Promise<PngMetadata> {
  if (blob.type !== "image/png") throw new Error("The generated image is not a PNG.");
  const source = new Uint8Array(await readBlobAsArrayBuffer(blob));
  if (source.length < PNG_SIGNATURE_LENGTH
      || PNG_SIGNATURE.some((byte, index) => source[index] !== byte)) {
    throw new Error("The generated PNG is invalid.");
  }

  let width: number | null = null;
  let height: number | null = null;
  let horizontalPixelsPerMetre: number | null = null;
  let verticalPixelsPerMetre: number | null = null;
  let densityUnit: number | null = null;
  let offset = PNG_SIGNATURE_LENGTH;

  while (offset + 12 <= source.length) {
    const view = new DataView(source.buffer, source.byteOffset + offset);
    const length = view.getUint32(0);
    const end = offset + 12 + length;
    if (end > source.length) throw new Error("The generated PNG is invalid.");
    const type = new TextDecoder().decode(source.slice(offset + 4, offset + 8));
    const data = new DataView(source.buffer, source.byteOffset + offset + 8, length);

    if (type === "IHDR") {
      if (length !== 13) throw new Error("The generated PNG is invalid.");
      width = data.getUint32(0);
      height = data.getUint32(4);
    } else if (type === "pHYs") {
      if (length !== 9) throw new Error("The generated PNG is invalid.");
      horizontalPixelsPerMetre = data.getUint32(0);
      verticalPixelsPerMetre = data.getUint32(4);
      densityUnit = data.getUint8(8);
    }

    offset = end;
    if (type === "IEND") break;
  }

  if (width === null || height === null) throw new Error("The generated PNG is invalid.");
  return { width, height, horizontalPixelsPerMetre, verticalPixelsPerMetre, densityUnit };
}

export async function assertPrintReadyPng(blob: Blob, widthCm: number, heightCm: number, dpi = PRINT_DPI): Promise<void> {
  const expectedSize = getPngRasterSize(widthCm, heightCm, dpi);
  const expectedPixelsPerMetre = Math.round(dpi / 0.0254);
  let metadata: PngMetadata;
  try {
    metadata = await readPngMetadata(blob);
  } catch {
    throw new Error("The print-quality PNG could not be verified. Use Download PNG (600 ppi) instead.");
  }
  if (metadata.width !== expectedSize.width
      || metadata.height !== expectedSize.height
      || metadata.horizontalPixelsPerMetre !== expectedPixelsPerMetre
      || metadata.verticalPixelsPerMetre !== expectedPixelsPerMetre
      || metadata.densityUnit !== 1) {
    throw new Error("The print-quality PNG could not be verified. Use Download PNG (600 ppi) instead.");
  }
}

export async function svgToPng(svg: string, widthCm: number, heightCm: number, dpi = PRINT_DPI): Promise<Blob> {
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("The diagram could not be rendered."));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    const rasterSize = getPngRasterSize(widthCm, heightCm, dpi);
    canvas.width = rasterSize.width;
    canvas.height = rasterSize.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The browser cannot create the PNG.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return setPngDensity(await canvasToBlob(canvas), Math.round(dpi / 0.0254));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function renderDiagramPng(document: DiagramDocumentV1, view: GraphView = "pupil"): Promise<Blob> {
  const metrics = getExportMetrics(document);
  const size = getPngRasterSize(metrics.widthCm, metrics.heightCm);
  if (size.width * size.height > 32_000_000) throw new Error("The graph is too large to print. Move distant equation labels closer to the grid.");
  const source = renderDiagramSvg(document, view);
  const svg = document.styleProfile === "portable-v1" ? await embedPortableFonts(source) : source;
  return svgToPng(svg, metrics.widthCm, metrics.heightCm, PRINT_DPI);
}
