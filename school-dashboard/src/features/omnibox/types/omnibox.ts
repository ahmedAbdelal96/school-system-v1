export type OmniboxCategory =
  | 'navigation'
  | 'students'
  | 'teachers'
  | 'parents'
  | 'classes'
  | 'invoices';

export interface OmniboxItem {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  category: OmniboxCategory;
  badge?: string;
}

export interface OmniboxServerResponse {
  students: OmniboxItem[];
  teachers: OmniboxItem[];
  parents: OmniboxItem[];
  classes: OmniboxItem[];
  invoices: OmniboxItem[];
}
