import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { CheckCircleIcon } from "../svg_icons";
import { useNavigate } from "react-router-dom";
import "react-toastify/dist/ReactToastify.css";

// How long the screen waits after the code is copied or downloaded.
const AFTER_SAVE_SECONDS = 10;

/**
 * Copy text to the clipboard. navigator.clipboard only works on HTTPS pages,
 * and a hotspot's captive portal is often plain HTTP, so fall back to the
 * older execCommand("copy") there. Returns whether the copy worked.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the older method
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  document.body.removeChild(textarea);
  return copied;
}

interface SuccessViewProps {
  voucherCode: string | null;
  onDone: () => void;
  paymentProvider?: string | null;
}

const SuccessView = ({
  voucherCode,
  onDone,
  paymentProvider = null,
}: SuccessViewProps) => {
  const [phoneNumber, setPhoneNumber] = useState("");
  // The code is shown only once, so the screen stays until the customer has
  // copied or downloaded it. After that it moves on by itself.
  const [codeSaved, setCodeSaved] = useState(false);
  const [countdown, setCountdown] = useState(AFTER_SAVE_SECONDS);
  const navigate = useNavigate();
  const [showPhoneInput, setShowPhoneInput] = useState(
    paymentProvider === "stripe"
  ); // <--- Show phone input for Stripe

  useEffect(() => {
    if (!codeSaved) return;
    if (countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      // Back to the portal, where the customer logs in with the code.
      onDone();
      navigate("/");
    }
  }, [codeSaved, countdown, navigate, onDone]);

  const handleContinue = () => {
    onDone();
    navigate("/");
  };

  const handleCopyToClipboard = async () => {
    if (!voucherCode) return;
    if (await copyText(voucherCode)) {
      setCodeSaved(true);
      toast.success("Voucher code copied to clipboard!", {
        position: "top-right",
        autoClose: 3000,
      });
    } else {
      toast.error("Couldn't copy. Please write the code down or download it.", {
        position: "top-right",
        autoClose: 5000,
      });
    }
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
    setCodeSaved(true);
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

      <p className="text-lg text-gray-700 mb-2 text-center">
        Your voucher code is below. You will need it every time you connect to
        the WiFi.
      </p>
      <p
        role="alert"
        className="text-base font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2 mb-4 text-center"
      >
        This code won't be shown again. Copy or download it before you leave
        this page.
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

      {codeSaved ? (
        <div className="mt-8 flex flex-col items-center space-y-3">
          <p className="text-gray-600 text-lg font-semibold">
            Code saved. Continuing in{" "}
            <span className="text-blue-500">{countdown}</span> seconds...
          </p>
          <button
            onClick={handleContinue}
            className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-400"
          >
            Continue now
          </button>
        </div>
      ) : (
        <p className="text-gray-600 mt-8 text-base">
          This page stays open until you copy or download your code.
        </p>
      )}
    </div>
  );
};

export default SuccessView;
