import { previewImage, PREVIEW_SIZE } from "./receipt-image";

export const alt = "Commit receipt: how many of your last 60 commits name an AI co-author?";
export const size = PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return previewImage(null);
}
