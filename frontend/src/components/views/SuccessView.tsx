import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { CheckCircleIcon } from "../svg_icons";
import { useNavigate } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";

interface SuccessViewProps {
  voucherCode: string | null;
  onDone: () => void;
  paymentProvider: string | null;
}

const SuccessView = ({
  voucherCode,
  onDone,
  paymentProvider,
}: SuccessViewProps) => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [countdown, setCountdown] = useState(20); // Increased to 20 seconds
  const navigate = useNavigate();
  const [showPhoneInput, setShowPhoneInput] = useState(
    paymentProvider === "stripe"
  ); // <--- Show phone input for Stripe

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      // Redirect after countdown
      navigate("/internet-connected"); // Replace google.com with a custom "Internet Connected" page
      onDone(); // Reset the state
    }
  }, [countdown, navigate, onDone]);

  const handleCopyToClipboard = () => {
    if (!voucherCode) return;
    navigator.clipboard.writeText(voucherCode);
    toast.success("Voucher code copied to clipboard!", {
      position: "top-right",
      autoClose: 3000,
    });
  };

  const handleDownloadCode = () => {
    if (!voucherCode) return;
    const element = document.createElement("a");
    const file = new Blob([voucherCode], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = "voucher_code.txt";
    document.body.appendChild(element); // Required for this to work in FireFox
    element.click();
    document.body.removeChild(element); // Clean up
  };

  const handleSubmitPhoneNumber = async () => {
    try {
      await axios.post("/api/vouchers/update-phone", {
        voucherCode,
        phoneNumber,
      }); // <- Update your endpoint
      toast.success("SMS sent!", { position: "top-right", autoClose: 3000 });
      setShowPhoneInput(false); // Hide input after success
    } catch (error) {
      console.error("Error submitting phone number:", error);
      toast.error("Failed to send SMS. Please try again.", {
        position: "top-right",
        autoClose: 3000,
      });
    }
  };

  if (!voucherCode) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-green-50">
        <p className="text-xl font-semibold text-gray-700">
          Generating your code... Please wait.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-green-50">
      <CheckCircleIcon className="w-20 h-20 text-green-500 mb-6" />
      <h2 className="text-3xl font-bold text-green-700 mb-4">
        Payment Successful!
      </h2>

      {/* New informative message */}
      <p className="text-lg text-gray-700 mb-4 text-center">
        Your voucher code is below.{" "}
        <strong className="font-semibold">Please save this code!</strong> You
        will need it every time you want to connect to the WiFi.
      </p>

      <div className="bg-white p-6 rounded-lg shadow-md text-center">
        <p className="text-xl font-semibold text-blue-600 break-all">
          {voucherCode}
        </p>
        <div className="mt-4 flex justify-center space-x-4">
          <button
            onClick={handleCopyToClipboard}
            className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Copy to Clipboard
          </button>
          <button
            onClick={handleDownloadCode}
            className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-2 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            Download as TXT
          </button>
        </div>
      </div>

      {/* <--- Conditionally Render Phone Number Input */}
      {showPhoneInput && (
        <div className="mt-6">
          <p className="text-gray-700 mb-2">
            To receive your voucher via SMS, enter your phone number:
          </p>
          <div className="flex space-x-2">
            <input
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Enter phone number"
              className="w-full px-4 py-2 rounded-md border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSubmitPhoneNumber}
              className="bg-green-500 hover:bg-green-600 text-white font-semibold py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-green-400"
            >
              Submit
            </button>
          </div>
        </div>
      )}

      {/* Updated Countdown Timer */}
      <p className="text-gray-600 mt-8 text-lg font-semibold">
        Redirecting in <span className="text-blue-500">{countdown}</span>{" "}
        seconds...
      </p>
    </div>
  );
};

export default SuccessView;
