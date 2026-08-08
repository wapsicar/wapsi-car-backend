import ws from "k6/ws";
import { check } from "k6";

export const options = { scenarios: { sockets: { executor: "ramping-vus", startVUs: 0, stages: [{ duration: "20s", target: 100 }, { duration: "30s", target: 100 }, { duration: "10s", target: 0 }] } }, thresholds: { checks: ["rate>0.99"] } };
const socketUrl = (__ENV.BASE_URL || "http://localhost:5000").replace(/^http/, "ws");

export function setup() {
  if (!__ENV.ACCESS_TOKEN) throw new Error("ACCESS_TOKEN is required");
}

export default function () {
  const response = ws.connect(`${socketUrl}/socket.io/?EIO=4&transport=websocket&access_token=${encodeURIComponent(__ENV.ACCESS_TOKEN)}`, {}, (socket) => {
    socket.on("open", () => socket.send("40"));
    socket.on("message", (message) => { if (String(message).startsWith("0")) socket.send("40"); });
    socket.setTimeout(() => socket.close(), Number(__ENV.HOLD_MS || 10000));
  });
  check(response, { "websocket upgrade accepted": (r) => r && r.status === 101 });
}
