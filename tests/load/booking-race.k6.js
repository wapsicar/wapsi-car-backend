import http from "k6/http";
import { check } from "k6";

export const options = { scenarios: { bookingRace: { executor: "shared-iterations", vus: 20, iterations: 20, maxDuration: "30s" } }, thresholds: { http_req_duration: ["p(95)<1500"] } };
const baseUrl = __ENV.BASE_URL || "http://localhost:5000";

export function setup() {
  if (!__ENV.USER_TOKEN || !__ENV.BOOKING_PAYLOAD) throw new Error("USER_TOKEN and BOOKING_PAYLOAD JSON are required");
  try { JSON.parse(__ENV.BOOKING_PAYLOAD); } catch { throw new Error("BOOKING_PAYLOAD must be valid JSON"); }
}

export default function () {
  const response = http.post(`${baseUrl}/api/v1/user/bookings/hourly-rental`, __ENV.BOOKING_PAYLOAD, { headers: { Authorization: `Bearer ${__ENV.USER_TOKEN}`, "Content-Type": "application/json" } });
  check(response, { "race handled without server error": (r) => r.status < 500, "created or rejected consistently": (r) => [201, 409, 422].includes(r.status) });
}
