// src/types/auth.ts

export type UserRole = 'patient' | 'doctor' | 'admin' | 'retailer';

export interface User {
  id: string;
  _id?: string;
  firstName: string;
  lastName: string;
  email: string;
  countryCode?: string;
  phone?: string;
  role: UserRole;
  profileImage?: string | null;
  gender?: string;
  age?: number;
  dob?: string | null;
  zipCode?: string;
  address?: string;
  // Doctor specific fields
  registrationNumber?: string;
  specialization?: string[] | string;
  experience?: number;
  education?: string;
  college?: string;
  designation?: string;
  timings?: string;
  price?: number;
  dietPlanFee?: number;
  approvalStatus?: 'Pending' | 'Approved' | 'Rejected' | string;
  upiId?: string;
  certificate?: string | null;
  qrCode?: string | null;
  cashfreeBeneficiaryId?: string | null;
  forcePasswordReset?: boolean;
  languages?: string[];
  introduction?: string;
  rating?: number;
  reviewCount?: number;
  bankDetails?: {
    preferredMode?: 'bank_account' | 'upi' | null;
    accountHolderName?: string | null;
    accountNumber?: string | null;
    ifscCode?: string | null;
    bankName?: string | null;
    upiId?: string | null;
    isSubmitted?: boolean;
  };
}

export interface LoginResponse {
  message: string;
  token: string;
  user: User;
  forcePasswordReset?: boolean;
}

export interface RegisterPatientPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode?: string;
  dob?: string;
  gender: string;
  zipCode: string;
  password: string;
}

export interface RegisterDoctorPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  countryCode?: string;
  dob?: string;
  gender: string;
  zipCode: string;
  registrationNumber: string;
  specialization: string;
  experience: number;
  education: string;
  designation: string;
  price: number;
  upiId?: string;
  password: string;
  confirmPassword?: string;
  certificateUri?: string;
  certificateFileName?: string;
  certificateMimeType?: string;
}
