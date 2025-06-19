export interface FormData {
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  address: string;
  birthdate: string;
  contactNumber: string;
  email: string;
  date: string;
  guestStatus: 'first-time' | 'regular' | '';
  interests: {
    christian: boolean;
    volunteer: boolean;
    member: boolean;
    baptism: boolean;
  };
  prayerRequest: string;
}

export interface ValidationErrors {
  [key: string]: string;
}