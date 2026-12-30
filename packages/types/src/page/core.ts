/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TLogoProps } from "../common";
import type { EPageAccess } from "../enums";
import type { TPageExtended } from "./extended";

export type TPage = {
  access: EPageAccess | undefined;
  archived_at: string | null | undefined;
  color: string | undefined;
  created_at: Date | undefined;
  created_by: string | undefined;
  description_json: object | undefined;
  description_html: string | undefined;
  id: string | undefined;
  is_favorite: boolean;
  is_locked: boolean;
  label_ids: string[] | undefined;
  name: string | undefined;
  owned_by: string | undefined;
  parent?: string | null;
  project_ids?: string[] | undefined;
  updated_at: Date | undefined;
  updated_by: string | undefined;
  workspace: string | undefined;
  logo_props: TLogoProps | undefined;
  view_props?: TPageViewProps;
  // position among sibling pages in the sidebar tree, lowest first
  sort_order?: number;
  deleted_at: Date | undefined;
} & TPageExtended;

// shared per-page display settings, stored on the page for every viewer
export type TPageViewProps = {
  full_width?: boolean;
  // shows the page as its own item next to "Pages" in the project sidebar
  sidebar_pinned?: boolean;
  // offered as a starting point when creating a page in the project
  is_template?: boolean;
  // the parent whose document already got a link to this page, so the parent's editor adds it once (not again
  // after someone deletes it); a page moved under another parent gets a link there
  linked_in_parent?: string;
};

export type TPageFromTemplatePayload = {
  name?: string;
  // replaces the template's icon when set
  logo_props?: TLogoProps;
  parent?: string | null;
  access?: EPageAccess;
};

// page filters
export type TPageNavigationTabs = "public" | "private" | "archived";

export type TPageFiltersSortKey = "name" | "created_at" | "updated_at" | "opened_at";

export type TPageFiltersSortBy = "asc" | "desc";

export type TPageFilterProps = {
  created_at?: string[] | null;
  created_by?: string[] | null;
  favorites?: boolean;
  labels?: string[] | null;
};

export type TPageFilters = {
  searchQuery: string;
  sortKey: TPageFiltersSortKey;
  sortBy: TPageFiltersSortBy;
  filters?: TPageFilterProps;
};

export type TPageEmbedType = "mention" | "issue";

// a comment on a page; a comment without a parent starts a thread, inline threads carry anchor_id
export type TPageComment = {
  id: string;
  page: string;
  project: string;
  workspace: string;
  parent: string | null;
  anchor_id: string | null;
  comment_html: string;
  comment_stripped: string;
  actor: string;
  edited_at: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
};

export type TPageVersion = {
  created_at: string;
  created_by: string;
  deleted_at: string | null;
  description_binary?: string | null;
  description_html?: string | null;
  description_json?: object;
  id: string;
  last_saved_at: string;
  owned_by: string;
  page: string;
  updated_at: string;
  updated_by: string;
  workspace: string;
};

export type TDocumentPayload = {
  description_binary: string;
  description_html: string;
  description_json: object;
};

export type TWebhookConnectionQueryParams = {
  documentType: "project_page" | "team_page" | "workspace_page";
  projectId?: string;
  teamId?: string;
  workspaceSlug: string;
};
