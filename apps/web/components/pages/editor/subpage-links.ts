/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { EPageAccess } from "@plane/types";
import type { JSONContent, TPageViewProps } from "@plane/types";

/**
 * Notion-like subpages: a page made inside another one (the `/page` command, "Turn into page", the sidebar, a move
 * under a new parent, a duplicate, the API) shows up as a link in its parent's document. The `/page` command and
 * "Turn into page" write that link themselves; for every other way, the parent's editor appends it the next time
 * someone who can edit the parent has it open. Each subpage is linked once per parent (`view_props.linked_in_parent`),
 * so a link someone deleted on purpose is not added back.
 */

export type TSubpageCandidate = {
  id?: string | undefined;
  name?: string | undefined;
  parent?: string | null | undefined;
  access?: EPageAccess | undefined;
  archived_at?: string | null | undefined;
  deleted_at?: Date | string | null | undefined;
  view_props?: TPageViewProps | undefined;
};

export type TSubpageLinkPlan<T extends TSubpageCandidate> = {
  // not mentioned anywhere in the parent's document yet: append a link
  toAppend: T[];
  // already linked (by the `/page` command, "Turn into page", a person): only remember it
  toMark: T[];
};

// every string in the document: link hrefs, mention ids, text
const collectStrings = (node: unknown, out: string[]) => {
  if (typeof node === "string") {
    out.push(node);
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectStrings(item, out);
    return;
  }
  if (node && typeof node === "object") {
    for (const value of Object.values(node)) collectStrings(value, out);
  }
};

// a private subpage is linked only from a private parent, so nobody else sees a link they cannot open
const isLinkable = (child: TSubpageCandidate, parent: { id: string; access: EPageAccess | undefined }) =>
  !!child.id &&
  child.id !== parent.id &&
  child.parent === parent.id &&
  !child.archived_at &&
  !child.deleted_at &&
  (child.access !== EPageAccess.PRIVATE || parent.access === EPageAccess.PRIVATE);

/** The subpages of `parent` its document should get a link to, and those it already links but has not recorded. */
export const planSubpageLinks = <T extends TSubpageCandidate>(
  parent: { id: string; access: EPageAccess | undefined },
  candidates: T[],
  document: unknown
): TSubpageLinkPlan<T> => {
  const pending = candidates.filter(
    (child) => isLinkable(child, parent) && child.view_props?.linked_in_parent !== parent.id
  );
  if (pending.length === 0) return { toAppend: [], toMark: [] };
  const strings: string[] = [];
  collectStrings(document, strings);
  const isMentioned = (id: string) => strings.some((value) => value.includes(id));
  return {
    toAppend: pending.filter((child) => !isMentioned(child.id as string)),
    toMark: pending.filter((child) => isMentioned(child.id as string)),
  };
};

/**
 * A page mention: the same chip the "@" menu inserts. It shows the page's current icon and title, and links to the
 * project the page lives in, wherever the parent was opened from.
 */
export const pageMentionNode = (pageId: string, mentionId: string): JSONContent => ({
  type: "mention",
  attrs: { id: mentionId, entity_identifier: pageId, entity_name: "page_mention" },
});

/** One paragraph per subpage, each a mention of that page. */
export const buildSubpageLinkBlocks = (pageIds: string[], newId: () => string): JSONContent[] =>
  pageIds.map((pageId) => ({ type: "paragraph", content: [pageMentionNode(pageId, newId())] }));

const PAGE_HREF = /\/pages\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?(?:[?#].*)?$/i;

/** The page a link points to (`…/pages/<id>`), or null. */
export const pageIdFromHref = (href: string): string | null => PAGE_HREF.exec(href)?.[1]?.toLowerCase() ?? null;
