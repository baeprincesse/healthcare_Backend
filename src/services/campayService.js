const CAMPAY_BASE_URL =
  process.env.CAMPAY_BASE_URL || "https://demo.campay.net";

let accessToken = null;
let tokenExpiresAt = 0;

export const getCamPayToken = async () => {
  if (accessToken && Date.now() < tokenExpiresAt) {
    return accessToken;
  }

  const response = await fetch(`${CAMPAY_BASE_URL}/api/token/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username: process.env.CAMPAY_USERNAME,
      password: process.env.CAMPAY_PASSWORD,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("CamPay authentication error:", data);
    throw new Error("Unable to authenticate with CamPay.");
  }

  accessToken = data.token;

  // Keep a small safety margin before expiry.
  tokenExpiresAt = Date.now() + 50 * 60 * 1000;

  return accessToken;
};

export const initiateCamPayPayment = async ({
  amount,
  phoneNumber,
  description,
}) => {
  const token = await getCamPayToken();

  const response = await fetch(`${CAMPAY_BASE_URL}/api/collect/`, {
    method: "POST",
    headers: {
      Authorization: `Token ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: String(amount),
      currency: "XAF",
      from: phoneNumber,
      description,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("CamPay payment error:", data);
    throw new Error(
      data?.message || "CamPay payment initiation failed."
    );
  }

  return data;
};

export const checkCamPayPaymentStatus = async (reference) => {
  const token = await getCamPayToken();

  const response = await fetch(
    `${CAMPAY_BASE_URL}/api/transaction/${reference}/`,
    {
      method: "GET",
      headers: {
        Authorization: `Token ${token}`,
      },
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("CamPay status error:", data);
    throw new Error(
      data?.message || "Unable to check CamPay payment status."
    );
  }

  return data;
};