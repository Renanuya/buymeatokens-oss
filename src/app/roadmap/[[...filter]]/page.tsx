import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { ArrowUpRight } from "@/components/icons";
import { BrowsePage } from "@/components/page-title";
import { external, RoadmapGroups } from "@/components/roadmap-list";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Chip } from "@/components/ui/chip";
import { TabLinks } from "@/components/ui/tab-links";
import { TextLink } from "@/components/ui/text-link";
import { DISCORD_URL, IDEAS_URL, SOURCE_URL } from "@/lib/config";
import { AREAS, areaLabel, filterItems, groupItems, loadRoadmap, parseFilter, roadmapFilters, roadmapPath, STAGES, type Roadmap, type RoadmapFilter } from "@/lib/roadmap";

// The page is the project's GitHub issues (src/lib/roadmap.ts, docs/roadmap.md), refreshed every five minutes. Each
// tab and filter is a path of its own instead of ?view=…, which would make the page dynamic: a built page keeps its
// last good copy when GitHub doesn't answer, and the tabs work without JavaScript.
export const revalidate = 300;
export const dynamicParams = false;

type Props = { params: Promise<{ filter?: string[] }> };

export function generateStaticParams() {
  return roadmapFilters().map((filter) => ({ filter: roadmapPath(filter).split("/").slice(2) }));
}

const TITLES = { planned: "Roadmap", "in-progress": "In progress", shipped: "Shipped" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const filter = parseFilter((await params).filter);
  if (!filter) return { title: "Not found" };
  return {
    title: TITLES[filter.stage],
    description: "What's planned for buymeatokens, what's being built now and what has shipped, straight from the project's open source issues.",
    // An area is a part of its tab, not another page to find.
    alternates: { canonical: roadmapPath({ stage: filter.stage, area: null }) },
  };
}

const ISSUES_URL = `${SOURCE_URL}/issues`;
const SHIPPED_URL = `${ISSUES_URL}?q=${encodeURIComponent("is:issue is:closed reason:completed")}`;

function Filters({ roadmap, filter }: { roadmap: Roadmap; filter: RoadmapFilter }) {
  const has = (candidate: RoadmapFilter) => filterItems(roadmap.items, candidate).length > 0;
  const areas = AREAS.filter(({ key }) => key === filter.area || has({ stage: filter.stage, area: key }));
  return (
    <>
      <TabLinks
        label="Status"
        variant="section"
        scroll={false}
        items={STAGES.map(({ key, label }) => {
          // Another tab keeps the area while it has something there.
          const area = filter.area && (key === filter.stage || has({ stage: key, area: filter.area })) ? filter.area : null;
          return { href: roadmapPath({ stage: key, area }), label, current: key === filter.stage };
        })}
      />
      {(areas.length > 1 || filter.area) && (
        <nav aria-label="Area" className="mt-4 flex flex-wrap gap-2">
          {[null, ...areas.map(({ key }) => key)].map((area) => (
            <Chip
              key={area ?? "all"}
              href={roadmapPath({ stage: filter.stage, area })}
              scroll={false}
              picked={area === filter.area}
              aria-current={area === filter.area ? "page" : undefined}
            >
              {area ? areaLabel(area) : "All"}
            </Chip>
          ))}
        </nav>
      )}
    </>
  );
}

const EMPTY = { planned: "Nothing planned here", "in-progress": "Nothing in progress here", shipped: "Nothing shipped here yet" };

function Board({ roadmap, filter }: { roadmap: Roadmap; filter: RoadmapFilter }) {
  const groups = groupItems(filterItems(roadmap.items, filter), filter.stage);
  const shipped = filter.stage === "shipped";
  const more = shipped ? roadmap.moreShipped : roadmap.moreOpen;
  return (
    <>
      <Filters roadmap={roadmap} filter={filter} />
      {groups.length > 0 ? (
        <RoadmapGroups groups={groups} showKind={shipped} />
      ) : (
        <EmptyState title={EMPTY[filter.stage]} hint="New issues show up here on their own.">
          {filter.area ? (
            <p className="text-sm"><TextLink look="inline" href={roadmapPath({ ...filter, area: null })}>See all areas</TextLink></p>
          ) : (
            <TextLink look="arrow" href={ISSUES_URL}>
              See the issues on GitHub <ArrowUpRight />
            </TextLink>
          )}
        </EmptyState>
      )}
      {more && (
        <p className="mt-6">
          <TextLink look="quiet" href={shipped ? SHIPPED_URL : ISSUES_URL} {...external(ISSUES_URL)}>
            {shipped ? "Everything older is on GitHub" : "The rest is on GitHub"}
          </TextLink>
        </p>
      )}
    </>
  );
}

export default async function RoadmapPage({ params }: Props) {
  const filter = parseFilter((await params).filter);
  if (!filter) notFound();
  const roadmap = await loadRoadmap();
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <BrowsePage
        title="Roadmap"
        description={<>Follow our work on <TextLink look="inline" href={ISSUES_URL} {...external(ISSUES_URL)}>GitHub</TextLink>.</>}
      >
        {roadmap ? (
          <Board roadmap={roadmap} filter={filter} />
        ) : (
          <EmptyState title="The roadmap is on its way" hint="It comes from GitHub, which didn't answer just now.">
            <TextLink look="arrow" href={ISSUES_URL} {...external(ISSUES_URL)}>
              See the issues on GitHub <ArrowUpRight />
            </TextLink>
          </EmptyState>
        )}
        <p className="mt-6 border-t border-line pt-6 text-sm leading-relaxed text-muted">
          Missing something? <TextLink look="inline" href={IDEAS_URL} {...external(IDEAS_URL)}>Share an idea</TextLink> or{" "}
          <TextLink look="inline" href={DISCORD_URL} {...external(DISCORD_URL)}>talk to us on Discord</TextLink>.
        </p>
      </BrowsePage>
      <SiteFooter />
    </div>
  );
}
