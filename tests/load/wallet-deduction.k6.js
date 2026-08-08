import http from "k6/http";
import { check } from "k6";

export const options = { scenarios: { deductions: { executor: "shared-iterations", vus: 20, iterations: 20, maxDuration: "30s" } }, thresholds: { http_req_duration: ["p(95)<1000"] } };
const baseUrl = __ENV.BASE_URL || "http://localhost:5000";

export function setup() {
  if (!__ENV.ADMIN_TOKEN || !__ENV.VENDOR_ID) throw new Error("ADMIN_TOKEN and VENDOR_ID are required");
}

export default function () {
  const uniqueReference = `load-${__VU}-${__ITER}-${Date.now()}`;
  const body = { amount: Number(__ENV.AMOUNT || 1), transactionType: "adjustment", paymentMethod: "system", referenceNumber: uniqueReference, description: "Concurrency load test" };
  const response = http.post(`${baseUrl}/api/v1/admin/wallets/vendor/${__ENV.VENDOR_ID}/debit`, JSON.stringify(body), { headers: { Authorization: `Bearer ${__ENV.ADMIN_TOKEN}`, "Content-Type": "application/json" } });
  check(response, { "deduction handled": (r) => [200, 201, 409, 422].includes(r.status) });
}
