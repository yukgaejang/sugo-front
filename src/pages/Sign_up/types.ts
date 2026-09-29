// 이메일은 @ 앞부분만 입력받고, 도메인은 화면에 고정으로 보여줌
// 서버로 보낼 때: `${form.email}${EMAIL_DOMAIN}`
export const EMAIL_DOMAIN = "@gsm.hs.kr";

export type Role = "" | "teacher" | "student";

export type SignupForm = {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
  name: string;
  role: Role;
};