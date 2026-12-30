/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import type { RefObject } from "react";
import type { CollaborationState, EditorRefApi } from "@plane/editor";
// hooks
import { EPageStoreType, usePageStore } from "@/hooks/store";
// store
import type { TPageInstance } from "@/store/pages/base-page";
import type { TProjectPage } from "@/store/pages/project-page";
// local imports
import { buildSubpageLinkBlocks, planSubpageLinks } from "./subpage-links";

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
 * Appends a link to every subpage the open page's document does not link yet (see `subpage-links.ts`). Runs only for
 * someone who can edit the page, once the document is synced with the server; the links are an ordinary
 * collaborative edit, so everyone with the page open sees them at once.
 */
export const useSubpageLinks = ({
  editorRef,
  editorReady,
  collaborationState,
  page,
  projectId,
  workspaceSlug,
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
  const pendingKey = children
    .filter((child) => child.view_props?.linked_in_parent !== parentId)
    .map((child) => `${child.id}:${child.access}:${child.archived_at ?? ""}`)
    .join(",");

  useEffect(() => {
    if (!canLink || !isSynced || !pendingKey || !parentId || !projectId) return;
    const timer = setTimeout(
      () => {
        const editor = editorRef.current;
        if (!editor) return;
        const candidates = getCurrentProjectPageIds(projectId)
          .map((id) => getPageById(id))
          .filter((candidate): candidate is TProjectPage => !!candidate && candidate.parent === parentId);
        const plan = planSubpageLinks({ id: parentId, access: page.access }, candidates, editor.getDocument().json);
        if (plan.toAppend.length > 0) {
          editor.appendContent(
            buildSubpageLinkBlocks(
              plan.toAppend.map((child) => ({ id: child.id as string, name: child.name })),
              (pageId) => `/${workspaceSlug}/projects/${projectId}/pages/${pageId}`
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
  }, [
    canLink,
    isSynced,
    pendingKey,
    parentId,
    projectId,
    workspaceSlug,
    page,
    editorRef,
    getCurrentProjectPageIds,
    getPageById,
  ]);
};
