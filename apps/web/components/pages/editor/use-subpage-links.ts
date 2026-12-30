/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import type { RefObject } from "react";
import { v4 as uuidv4 } from "uuid";
import type { CollaborationState, EditorRefApi } from "@plane/editor";
// hooks
import { EPageStoreType, usePageStore } from "@/hooks/store";
// store
import type { TPageInstance } from "@/store/pages/base-page";
import type { TProjectPage } from "@/store/pages/project-page";
// local imports
import { buildSubpageLinkBlocks, pageIdFromHref, pageMentionNode, planSubpageLinks } from "./subpage-links";

// Waits a moment, so the link the `/page` command or "Turn into page" is about to write lands first, and two people
// opening the parent together see each other's link before adding their own.
const SETTLE_MIN_MS = 1500;
const SETTLE_SPREAD_MS = 1500;

type TArgs = {
  editorRef: RefObject<EditorRefApi | null>;
  editorReady: boolean;
  collaborationState: CollaborationState | null;
  page: TPageInstance;
  projectId: string | undefined;
  workspaceSlug: string;
};

/**
 * Appends a mention of every subpage the open page's document does not link yet (see `subpage-links.ts`), and turns
 * a line holding only a plain link to one of its subpages (what the `/page` command and earlier versions wrote) into
 * a mention, so it shows the subpage's icon and opens it in its own project. Runs only for someone who can edit the
 * page, once the document is synced with the server; the changes are an ordinary collaborative edit, so everyone
 * with the page open sees them at once.
 */
export const useSubpageLinks = ({
  editorRef,
  editorReady,
  collaborationState,
  page,
  projectId,
  workspaceSlug: _workspaceSlug,
}: TArgs) => {
  const { getCurrentProjectPageIds, getPageById } = usePageStore(EPageStoreType.PROJECT);

  const parentId = page.id;
  const canLink = !!projectId && !!parentId && page.isContentEditable && !page.archived_at && !page.is_locked;
  const isSynced = editorReady && !!collaborationState?.isServerSynced && !collaborationState?.isServerDisconnected;

  // read inside the observer's render, so a new or moved subpage re-runs the effect
  const children: TProjectPage[] =
    canLink && projectId
      ? getCurrentProjectPageIds(projectId)
          .map((id) => getPageById(id))
          .filter((candidate): candidate is TProjectPage => !!candidate && candidate.parent === parentId)
      : [];
  const childrenKey = children
    .map(
      (child) => `${child.id}:${child.access}:${child.archived_at ?? ""}:${child.view_props?.linked_in_parent ?? ""}`
    )
    .join(",");

  useEffect(() => {
    if (!canLink || !isSynced || !childrenKey || !parentId || !projectId) return;
    const timer = setTimeout(
      () => {
        const editor = editorRef.current;
        if (!editor) return;
        const candidates = getCurrentProjectPageIds(projectId)
          .map((id) => getPageById(id))
          .filter((candidate): candidate is TProjectPage => !!candidate && candidate.parent === parentId);
        // plain links to subpages become mentions
        const childIds = new Set(candidates.map((child) => child.id).filter((id): id is string => !!id));
        editor.replaceStandaloneLinks((href) => {
          const pageId = pageIdFromHref(href);
          return pageId && childIds.has(pageId) ? pageMentionNode(pageId, uuidv4()) : null;
        });
        // subpages the document does not mention yet get one
        const plan = planSubpageLinks({ id: parentId, access: page.access }, candidates, editor.getDocument().json);
        if (plan.toAppend.length > 0) {
          editor.appendContent(
            buildSubpageLinkBlocks(
              plan.toAppend.map((child) => child.id as string),
              uuidv4
            )
          );
        }
        for (const child of [...plan.toAppend, ...plan.toMark]) {
          child
            .markLinkedInParent(parentId)
            .catch((error: unknown) => console.error("Error in recording a subpage link", error));
        }
      },
      SETTLE_MIN_MS + Math.random() * SETTLE_SPREAD_MS
    );
    return () => clearTimeout(timer);
  }, [canLink, isSynced, childrenKey, parentId, projectId, page, editorRef, getCurrentProjectPageIds, getPageById]);
};
