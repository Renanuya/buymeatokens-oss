import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PaymentMark, SolidGlyph } from "../src/components/glyph";
import { SocialIcon } from "../src/components/social-icons";
import { TokenUseMark } from "../src/components/token-use-icon";
import { renderBadge } from "../src/lib/badge";
import { arrowRight, diagonal, plus } from "../src/lib/font-awesome";
import { TOKEN_USE_ICONS } from "../src/lib/profile";
import { SOCIAL_NETWORKS } from "../src/lib/socials";
import { renderWall } from "../src/lib/wall";

describe("Font Awesome icons", () => {
  it("keeps every saved token-use choice and the default as an inline, decorative solid icon", () => {
    for (const icon of [null, ...TOKEN_USE_ICONS.map(({ name }) => name)]) {
      const markup = render(<TokenUseMark icon={icon} />);
      expect(markup).toContain('data-prefix="fas"');
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain('fill="currentColor"');
      expect(markup).toContain('<path d="M');
      expect(markup).not.toMatch(/<use|href=|stroke=/);
    }
  });

  it("uses brand artwork for networks and distinguishes the X logo from closing a dialog", () => {
    for (const key of [...SOCIAL_NETWORKS.map(({ key }) => key), "threads" as const]) {
      const markup = render(<SocialIcon network={key} />);
      expect(markup).toContain(key === "website" ? 'data-icon="globe"' : 'data-prefix="fab"');
    }
    expect(render(<SocialIcon network="x" />)).toContain('data-icon="x-twitter"');
    expect(render(<SolidGlyph name="x" />)).toContain('data-icon="xmark"');
  });

  it("uses the available payment logos and a dollar sign for USDC", () => {
    expect(render(<PaymentMark method="paypal" />)).toContain('data-icon="paypal"');
    expect(render(<PaymentMark method="stripe" />)).toContain('data-icon="stripe-s"');
    expect(render(<PaymentMark method="usdc" />)).toContain('data-icon="dollar-sign"');
  });

  it("embeds the same diagonal arrow in the app and standalone README images", () => {
    const wall = renderWall({ people: 2, units: 10, names: ["Ada"] });
    for (const svg of [render(<SolidGlyph name="arrow-up-right" />), renderBadge(null), wall]) {
      expect(svg).toContain(arrowRight.path);
      expect(svg).toContain(diagonal);
    }
    expect(wall).toContain(plus.path);
    expect(wall).toContain("Font Awesome Free");
  });
});
