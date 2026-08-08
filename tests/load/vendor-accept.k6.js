import http from "k6/http";
import { check } from "k6";

export const options = { scenarios: { accepts: { executor: "constant-arrival-rate", rate: 10, timeUnit: "1s", duration: "30s", preAllocatedVUs: 10, maxVUs: 50 } }, thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<750"] } };
const baseUrl = __ENV.BASE_URL || "http://localhost:5000";

export function setup() {
  if (!__ENV.VENDOR_TOKEN || !__ENV.BOOKING_ID) throw new Error("VENDOR_TOKEN and BOOKING_ID are required");
}

export default function () {
  const response = http.post(`${baseUrl}/api/v1/vendor/bookings/${__ENV.BOOKING_ID}/accept`, JSON.stringify({}), { headers: { Authorization: `Bearer ${__ENV.VENDOR_TOKEN}`, "Content-Type": "application/json" } });
  check(response, { "accepted or deterministic conflict": (r) => [200, 409, 422].includes(r.status) });
}
