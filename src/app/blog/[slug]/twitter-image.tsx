// Same preview image for X / Twitter cards.
import Image, { alt as ogAlt, size as ogSize } from "./opengraph-image";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = "image/png";
export const revalidate = 300;
export const generateStaticParams = () => [];
export default Image;
