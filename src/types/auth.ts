export type UserRole = 'admin' | 'user';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type OfficialDepartment =
  | '경영지원부'
  | '사업운영부'
  | '시설안전부'
  | '기획마케팅부';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  department: OfficialDepartment;
  position: string;
  requestNote: string;
  role: UserRole;
  status: ApprovalStatus;
  rejectionReason: string;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SignupRequestInput {
  name: string;
  department: string;
  position: string;
  requestNote: string;
}

export type AccessGateState =
  | 'loading'
  | 'unauthenticated'
  | 'needs_email_verification'
  | 'needs_signup'
  | 'pending'
  | 'rejected'
  | 'approved';
