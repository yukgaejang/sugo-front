export type Role = "" | "TEACHER" | "STUDENT";

export type SignupForm = {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
  name: string;
  role: Role;
};