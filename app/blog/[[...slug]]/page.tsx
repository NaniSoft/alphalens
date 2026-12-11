import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { ContentGrid01 } from '@nanisoft/prism-ui/blocks/content-grid-01';
import { EmptyState01 } from '@nanisoft/prism-ui/blocks/empty-state-01';
import { BlogPostPage } from '@nanisoft/prism-ui/pages/blog-post-page';

import { getMdxComponents } from '@/lib/mdx-components';
import { JsonLd } from '@/components/json-ld';
import { SiteChrome } from '@/components/SiteChrome';
import { displayDate, isoDate } from '@/lib/post-date';
import { blogSource } from '@/lib/source';

// Optional catch-all: `/blog` renders the reverse-chronological index,
// `/blog/<slug>` the post. The optional root keeps the static export
// satisfiable; drafts are excluded from params, the index, and prev/next —
// they cannot be reached.

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

function published() {
  return blogSource
    .getPages()
    .filter((post) => !post.data.draft)
    .sort((a, b) => (a.data.date < b.data.date ? 1 : -1));
}

export function generateStaticParams(): Array<{ slug?: string[] }> {
  return [{ slug: undefined }, ...published().map((post) => ({ slug: post.slugs }))];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) {
    return {
      title: 'Blog',
      alternates: { canonical: '/blog' },
      description:
        'Notes from building AlphaLens: live market-data capture, the unified data contract, and the research design above it.',
    };
  }
  const page = blogSource.getPage(slug);
  if (!page) return {};
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url },
  };
}

/**
 * The index stays this site's own content, and the post becomes the design system's
 * Page for one.
 *
 * The index is a deliberate design rather than a default: the four blog lists in this
 * family are four designs and the design system deliberately ships no index, so the four
 * dates, the four titles and the tag runs are composed here from the design system's
 * own primitives.
 *
 * The post moved because the frontmatter of a post is a contract and a contract belongs
 * to something that can be checked. `BlogPostPage` takes the title, the standfirst, the
 * displayed date and the machine date as separate props, so a field that is not passed
 * cannot quietly be missing, and it owns the trail to the neighbouring posts rather than
 * this site deriving it. Those two date props are the reason `lib/post-date.ts` exists:
 * both were handed the frontmatter's own string, so the reader was shown `2026-09-21`
 * and the Page was handed one string in two slots, which the design system's Page now
 * refuses at render. The index's `<time>` element is the same case in one element: its
 * text is the reading and its `datetime` is the value.
 *
 * **The eyebrow above the `h1` is gone.** It read `nanisoft · alphalens · blog`: the
 * header's wordmark, a separator, the site name and the page's own name, three elements
 * of one fact, above a heading that already says what the page is. The bar directly above
 * carries the wordmark, so the page said it again on arrival.
 *
 * Two words appear on the post that were not there before: the trail says `Previous` and
 * `Next` beside the titles, where the old markup drew an arrow glyph. A glyph is
 * punctuation a screen reader reads as punctuation; a word is a label.
 */
export default async function BlogPage({ params }: PageProps): Promise<ReactElement> {
  const { slug } = await params;

  if (!slug) {
    const posts = published();
    return (
      <SiteChrome current="/blog">
        {/*
          The Block owns its own section and its own heading, so the page names
          itself through it: `headingLevel="h1"` makes "Blog" the page's h1 and
          each post's title an h2, which is the outline a reader navigating by
          heading expects. Wrapping the Block in a second section used to nest a
          section inside a section and skip from h1 straight to h3, because the
          Block derives every entry's heading from the level its own section
          heading was given.
        */}
        <ContentGrid01
          variant="rows"
          headingLevel="h1"
          title="Blog"
          description={'Notes from building AlphaLens: what a live market-data layer actually takes, and the research design it makes possible. Every post states plainly what is running and what is still design.'}
          entries={posts.map((post) => ({
            id: post.url,
            title: post.data.title,
            summary: post.data.description,
            at: displayDate(post.data.date),
            category: post.data.tags.length > 0 ? post.data.tags.join(', ') : undefined,
            href: post.url,
            hrefLabel: 'Read post',
          }))}
          empty={
            <EmptyState01
              reason="first-run"
              title="Nothing published yet."
              body="The first post is being written."
            />
          }
        />
      </SiteChrome>
    );
  }

  const page = blogSource.getPage(slug);
  if (!page || page.data.draft) notFound();

  // Chronological prev/next across published posts.
  const chronological = [...published()].reverse();
  const index = chronological.findIndex((post) => post.url === page.url);
  const previous = index > 0 ? chronological[index - 1] : undefined;
  const next = index >= 0 && index < chronological.length - 1 ? chronological[index + 1] : undefined;

  const MDX = page.data.body;

  // The two URLs are string concatenation rather than a template literal, which is
  // for the honesty guard as much as for style: the guard scans source text for
  // every URL this file publishes, and a scanned URL should parse as a URL.
  const pageUrl = 'https://alphalens.nanisoft.com' + page.url;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: page.data.title,
    description: page.data.description,
    datePublished: isoDate(page.data.date),
    inLanguage: 'en',
    url: pageUrl,
    mainEntityOfPage: pageUrl,
    author: { '@type': 'Organization', name: 'NaniSoft', url: 'https://nanisoft.com' },
    publisher: { '@type': 'Organization', name: 'NaniSoft', url: 'https://nanisoft.com' },
  };

  return (
    <SiteChrome current="/blog">
      <JsonLd data={jsonLd} />
      <BlogPostPage
        title={page.data.title}
        description={page.data.description}
        date={displayDate(page.data.date)}
        dateTime={isoDate(page.data.date)}
        tags={page.data.tags.map((tag) => ({ label: tag }))}
        previous={previous ? { title: previous.data.title, href: previous.url } : undefined}
        next={next ? { title: next.data.title, href: next.url } : undefined}
        trailLabels={{ previous: 'Previous', next: 'Next' }}
        trailLabel="More posts"
      >
        <MDX components={getMdxComponents()} />
      </BlogPostPage>
    </SiteChrome>
  );
}
