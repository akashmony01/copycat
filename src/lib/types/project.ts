export interface Project {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithPages extends Project {
  pages: PageSummary[];
}

export interface PageSummary {
  id: string;
  url: string;
  title: string | null;
  status: "pending" | "fetching" | "ready" | "error";
  section_count: number;
  created_at: string;
}

export interface Page {
  id: string;
  project_id: string;
  url: string;
  title: string | null;
  status: "pending" | "fetching" | "ready" | "error";
  error_message: string | null;
  created_at: string;
}

export interface Section {
  id: string;
  page_id: string;
  order_index: number;
  name: string;
  original_tag: string | null;
  html_file: string;
  css_file: string;
  css_rule_count: number;
  asset_count: number;
  excluded: boolean;
  color: string;
  created_at: string;
}

export interface PageWithSections extends Page {
  sections: Section[];
}
