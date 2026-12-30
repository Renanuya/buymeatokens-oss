import type { ReactNode } from "react";
import { ArrowUpRight } from "@/components/icons";
import { SocialIcon } from "@/components/social-icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { IconTile } from "@/components/ui/icon-tile";
import { TextLink } from "@/components/ui/text-link";

type CardLink = { href: string; label: string };

const external = (href: string) => (href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {});

/**
 * The dark invitation card: an icon tile, an eyebrow, a title and a line of text, the first link as a button and
 * any others as quiet links beside it. The roadmap closes with it, and the home page uses it for the Discord.
 */
export function CommunityCard({
  eyebrow,
  title,
  text,
  links,
  icon,
  className = "",
}: {
  eyebrow: ReactNode;
  title: string;
  text: string;
  links: CardLink[];
  /** Defaults to the Discord mark. */
  icon?: ReactNode;
  className?: string;
}) {
  const [primary, ...more] = links;
  return (
    <Card as="article" tone="night" inset="none" className={`flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:gap-8 md:p-10 ${className}`.trimEnd()}>
      <IconTile size="lg" tone="soft">{icon ?? <SocialIcon network="discord" className="size-5" />}</IconTile>
      <div className="min-w-0 flex-1">
        <p className="eyebrow">{eyebrow}</p>
        <Heading as="h3" size="section" className="mt-2">{title}</Heading>
        <p className="mt-2 max-w-2xl leading-relaxed text-prose">{text}</p>
      </div>
      {primary && (
        <div className="flex shrink-0 flex-col items-center gap-3 self-center">
          <Button look="primary" href={primary.href} {...external(primary.href)}>
            {primary.label} <ArrowUpRight />
          </Button>
          {more.map((link) => (
            <TextLink key={link.href} look="quiet" href={link.href} {...external(link.href)} className="inline-flex items-center gap-1.5">
              {link.label} <ArrowUpRight />
            </TextLink>
          ))}
        </div>
      )}
    </Card>
  );
}
