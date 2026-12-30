import { ArrowUpRight, GitHubIcon } from "./icons";
import { Button } from "@/components/ui/button";

/** The GitHub sign-in button of the entry screens (/apply, /login), so its size and narrow-screen inset can't drift. */
export function GithubSignInButton({
  href,
  label = "Continue with GitHub",
  className = "w-full justify-between",
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  return (
    <Button look="primary" size="xl" href={href} className={className}>
      <span className="inline-flex items-center gap-2">
        <GitHubIcon />
        {label}
      </span>
      <ArrowUpRight className="size-3 shrink-0 max-xs:hidden" />
    </Button>
  );
}
