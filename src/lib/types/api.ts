export interface CreateProjectRequest {
  name: string;
}

export interface FetchPageRequest {
  projectId: string;
  url: string;
  pageName?: string;
}

export interface UpdateSectionRequest {
  name?: string;
  excluded?: boolean;
  mergeWith?: string;
}

export interface SSEEvent {
  step: string;
  message: string;
  progress: number;
}

export interface SSECompleteEvent {
  pageId: string;
  sectionCount: number;
}

export interface ApiError {
  error: string;
}
