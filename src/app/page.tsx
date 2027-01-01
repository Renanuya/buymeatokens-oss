import { HomePage, homeMetadata } from "./home-page";

// Real creators shown under the call to action; refreshed every few minutes.
export const revalidate = 300;

export const metadata = homeMetadata("en");

export default function Home() {
  return HomePage({ language: "en" });
}
