export type Role = "" | "teacher" | "student";

export type SignupForm = {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
  name: string;
  role: Role;
};