import { HomePage, homeMetadata } from "../home-page";

// As in ../page.tsx.
export const revalidate = 300;

export const metadata = homeMetadata("es");

export default function Home() {
  return HomePage({ language: "es" });
}
