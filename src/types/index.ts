export interface FormData {
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  address: string;
  birthdate: string;
  dateOfBaptism: string;
  contactNumber: string;
  email: string;
  dateOfSubmission: string;
  attendeesStatus: 'first-time' | 'regular' | '';
  interests: {
    christian: boolean;
    volunteer: boolean;
    member: boolean;
    baptism: boolean;
  };
  department: 'amd' | 'lmd' | 'ymd' | '';
  prayerRequest: string;
}

export interface ValidationErrors {
  [key: string]: string;
}