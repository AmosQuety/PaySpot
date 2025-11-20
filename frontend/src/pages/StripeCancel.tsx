import { useNavigate } from "react-router-dom";

const StripeCancel = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-slate-200 font-sans flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg text-center max-w-md">
        <h2 className="text-3xl font-bold text-gray-800 mb-4">
          Payment Cancelled
        </h2>
        <p className="text-gray-600 mb-6">
          Your payment was not completed. You can go back and try again.
        </p>
        <button
          onClick={() => navigate("/")}
          className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold py-3 rounded-lg shadow-lg hover:from-blue-700 hover:to-cyan-600 transition-all"
        >
          Return to Portal
        </button>
      </div>
    </div>
  );
};

export default StripeCancel;
