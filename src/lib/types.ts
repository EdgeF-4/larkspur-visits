export type Role = 'manager' | 'carer' | 'client';

export type Profile = {
  id: string;
  agency_id: string | null;
  role: Role | null;
  full_name: string;
};

export type Agency = { id: string; name: string; plan: 'free' | 'pro' };

export type VisitRow = {
  id: string;
  starts_at: string;
  status: 'planned' | 'done';
  clients: { id: string; display_name: string; address: string } | null;
};

export type ClientAccess = {
  door_code: string;
  contact_name: string;
  contact_phone: string;
};

export type Note = {
  id: string;
  body: string;
  created_at: string;
  photo_path: string | null;
  photo_url: string | null;
};
