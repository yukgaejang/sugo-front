export type Role = "" | "TEACHER" | "STUDENT";

export type SignupForm = {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
  name: string;
  role: Role;
  // 2단계에서 1단계로 돌아와도 남도록 1단계 화면 밖(부모)에 둠
  agree: boolean; // 개인정보 처리방침 동의
  verified: boolean; // 지금 이메일 + 인증번호로 인증을 마쳤는지 (이메일이나 인증번호를 고치면 false)
};