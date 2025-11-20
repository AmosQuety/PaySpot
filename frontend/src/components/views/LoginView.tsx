import { useState } from "react";

interface LoginViewProps {
  error: string | null;
  isProcessing: boolean;
  onLogin: (code: string) => void;
  onSwitchToSelectPlan: () => void;
}

const LoginView = ({
  error,
  isProcessing,
  onLogin,
  onSwitchToSelectPlan,
}: LoginViewProps) => {
  const [code, setCode] = useState("");

  const handleLogin = () => {
    if (code) {
      onLogin(code);
    }
  };

  return (
    <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-2xl border border-gray-200/50 p-6 md:p-8">
      <h1 className="text-3xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500 mb-6">
        Login with Access Code
      </h1>
      <p className="text-center text-gray-600 mb-4">
        Enter the access code you received after purchasing a WiFi plan.
      </p>

      <div className="mt-4">
        <label
          htmlFor="voucher"
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          Access Code:
        </label>
        <input
          type="text"
          id="voucher"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g., 37XN9A"
          className="w-full text-center tracking-widest font-mono px-4 py-3 rounded-lg shadow-sm border-gray-300 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition"
        />
      </div>

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded-lg mt-4 text-center">
          {error}
        </div>
      )}

      <div className="mt-6">
        <button
          onClick={handleLogin}
          disabled={isProcessing}
          className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold py-4 rounded-lg shadow-lg hover:from-blue-700 hover:to-cyan-600 transform hover:scale-105 transition-all duration-300 ease-in-out disabled:bg-gray-400 disabled:from-gray-400 disabled:to-gray-500 disabled:scale-100"
        >
          {isProcessing ? "Verifying..." : "Login & Connect"}
        </button>
      </div>

      <div className="text-center mt-6">
        <button
          onClick={onSwitchToSelectPlan}
          className="text-sm text-blue-600 hover:underline"
        >
          Need to buy a new plan?
        </button>
      </div>
    </div>
  );
};

export default LoginView;
