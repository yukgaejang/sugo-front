import { useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/su-go 로고.png";
import StepAccount from "./StepAccount";
import StepProfile from "./StepProfile";
import type { SignupForm } from "./types";
import "../login/login.css";
import "./signup.css";

function Signup() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<SignupForm>({
    email: "",
    code: "",
    password: "",
    passwordConfirm: "",
    name: "",
    role: "",
  });

  return (
    <div className="page signup-page">
      <div className="login-wrapper">

        {/* 로고 */}
        <img src={logo} alt="SU-GO 로고" />

        {/* 회원가입 카드 */}
        <div
          className={`login-box signup-box ${
            step === 1 ? "step-account" : "step-profile"
          }`}
        >

          {/* 제목 + 뒤로가기 (1단계에서만) */}
          <div className="signup-header">
            {step === 1 && (
              <button
                type="button"
                className="back-button"
                onClick={() => navigate("/login")}
                aria-label="로그인으로 돌아가기"
              >
                <svg width="14" height="24" viewBox="0 0 14 24" fill="none">
                  <path
                    d="M12 2L2 12l10 10"
                    stroke="#FFCE01"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
            <h1 className="login-title">Sign Up</h1>
          </div>

          {step === 1 ? (
            <StepAccount
              form={form}
              setForm={setForm}
              onNext={() => setStep(2)}
            />
          ) : (
            <StepProfile form={form} setForm={setForm} />
          )}
        </div>

      </div>
    </div>
  );
}

export default Signup;