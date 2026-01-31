import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const Settings = () => {
  const { user } = useAuth();
  const [qrCode, setQrCode] = useState(null);
  const [otp, setOtp] = useState("");
  const [mfaEnabled, setMfaEnabled] = useState(user?.mfaEnabled);
  const [message, setMessage] = useState("");

  const setupMFA = async () => {
    try {
      const res = await api.post("/auth/enable-mfa");
      setQrCode(res.data.qrCode);
      setMessage(res.data.message || "Scan the QR code with your authenticator app");
    } catch {
      setMessage("Failed to setup MFA");
    }
  };

  const verifyMFA = async () => {
    try {
      await api.post("/auth/verify-mfa-setup", { otp });
      setMfaEnabled(true);
      setQrCode(null);
      setOtp("");
      setMessage("MFA enabled successfully");
    } catch {
      setMessage("Invalid OTP");
    }
  };

  const disableMFA = async () => {
    await api.post("/auth/disable-mfa");
    setMfaEnabled(false);
    setMessage("MFA disabled");
  };

  return (
    <div className="max-w-xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Security Settings</h1>

      <div className="bg-gray-900 p-4 rounded-lg">
        <p className="mb-3">
          Multi-Factor Authentication:{" "}
          <span className={mfaEnabled ? "text-green-400" : "text-red-400"}>
            {mfaEnabled ? "Enabled" : "Disabled"}
          </span>
        </p>

        {!mfaEnabled && (
          <button
            onClick={setupMFA}
            className="bg-blue-600 px-4 py-2 rounded hover:bg-blue-700"
          >
            Enable MFA
          </button>
        )}

        {qrCode && (
          <div className="mt-4">
            <img src={qrCode} alt="MFA QR" className="mb-3" />
            <input
              type="text"
              placeholder="Enter OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full p-2 mb-2 text-black rounded"
            />
            <button
              onClick={verifyMFA}
              className="bg-green-600 px-4 py-2 rounded"
            >
              Verify OTP
            </button>
          </div>
        )}

        {mfaEnabled && (
          <button
            onClick={disableMFA}
            className="bg-red-600 px-4 py-2 mt-4 rounded"
          >
            Disable MFA
          </button>
        )}

        {message && <p className="mt-3 text-yellow-400">{message}</p>}
      </div>
    </div>
  );
};

export default Settings;
