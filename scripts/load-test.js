import http from "k6/http";
import { check, group, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://127.0.0.1:3000";
const MAX_VUS = Number(__ENV.MAX_VUS || 30);
const SIMULATE_DISTINCT_IPS = __ENV.SIMULATE_DISTINCT_IPS === "true";
const EXPECT_DEGRADED_HEALTH = __ENV.EXPECT_DEGRADED_HEALTH === "true";

export const options = {
  stages: [
    { duration: "20s", target: Math.max(5, Math.floor(MAX_VUS / 2)) },
    { duration: "40s", target: MAX_VUS },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    "http_req_duration{endpoint:livez}": ["p(95)<300"],
    "http_req_duration{endpoint:home}": [
      EXPECT_DEGRADED_HEALTH ? "p(95)<4500" : "p(95)<1500",
    ],
    "http_req_duration{endpoint:status}": [
      EXPECT_DEGRADED_HEALTH ? "p(95)<4500" : "p(95)<1500",
    ],
    "http_req_duration{endpoint:health}": [
      EXPECT_DEGRADED_HEALTH ? "p(95)<4500" : "p(95)<1500",
    ],
    http_req_failed: ["rate<0.02"],
  },
};

function buildHeaders(extra = {}) {
  if (!SIMULATE_DISTINCT_IPS) return extra;
  const octet3 = __VU % 250;
  const octet4 = (__ITER % 250) + 1;
  return {
    ...extra,
    "X-Forwarded-For": `10.20.${octet3}.${octet4}`,
  };
}

export default function () {
  const headers = buildHeaders();
  const allowedHealthStatuses = EXPECT_DEGRADED_HEALTH
    ? SIMULATE_DISTINCT_IPS
      ? [200, 503]
      : [200, 429, 503]
    : SIMULATE_DISTINCT_IPS
      ? [200]
      : [200, 429];
  const healthExpected = http.expectedStatuses(...allowedHealthStatuses);

  group("livez_probe", () => {
    const livezRes = http.get(`${BASE_URL}/api/livez`, {
      headers,
      tags: { endpoint: "livez" },
    });
    check(livezRes, {
      "livez status 200": (r) => r.status === 200,
    });
  });

  group("public_pages", () => {
    const homeRes = http.get(`${BASE_URL}/`, {
      headers,
      tags: { endpoint: "home" },
    });
    check(homeRes, {
      "home status 200": (r) => r.status === 200,
    });

    const statusRes = http.get(`${BASE_URL}/status`, {
      headers,
      tags: { endpoint: "status" },
    });
    check(statusRes, {
      "status page 200": (r) => r.status === 200,
    });
  });

  group("health_probe", () => {
    const healthRes = http.get(`${BASE_URL}/api/health`, {
      headers,
      responseCallback: healthExpected,
      tags: { endpoint: "health" },
    });
    check(healthRes, {
      "health status expected": (r) => allowedHealthStatuses.includes(r.status),
      "health has request id": (r) =>
        Boolean(r.headers["X-Request-Id"] || r.headers["x-request-id"]),
    });
  });

  sleep(1);
}
