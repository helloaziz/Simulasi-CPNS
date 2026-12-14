export interface BetterStackSla {
  availabilityPercent: number;
  totalDowntimeSeconds: number;
  incidentCount: number;
  windowDays: number;
  errorBudgetUsedPercent: number;
  fetchedAt: string;
}

export async function fetchBetterStackSla(
  targetPercent = 99.9,
  windowDays = 30
): Promise<BetterStackSla | null> {
  const token = process.env.BETTERSTACK_API_TOKEN;
  const monitorId = process.env.BETTERSTACK_MONITOR_ID;

  if (!token || !monitorId) return null;

  const toDate = new Date();
  const fromDate = new Date(toDate.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const from = fromDate.toISOString().slice(0, 10);
  const to = toDate.toISOString().slice(0, 10);

  const url = `https://uptime.betterstack.com/api/v2/monitors/${encodeURIComponent(
    monitorId
  )}/sla?from=${from}&to=${to}`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 300 },
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      data?: {
        attributes?: {
          availability?: number;
          total_downtime?: number;
          number_of_incidents?: number;
        };
      };
    };

    const attrs = json.data?.attributes;
    if (typeof attrs?.availability !== "number") return null;

    const totalBudgetMinutes = ((100 - targetPercent) / 100) * windowDays * 24 * 60;
    const downtimeMinutes = (attrs.total_downtime ?? 0) / 60;
    const errorBudgetUsedPercent =
      totalBudgetMinutes > 0
        ? Number(((downtimeMinutes / totalBudgetMinutes) * 100).toFixed(1))
        : 0;

    return {
      availabilityPercent: Number(attrs.availability.toFixed(4)),
      totalDowntimeSeconds: attrs.total_downtime ?? 0,
      incidentCount: attrs.number_of_incidents ?? 0,
      windowDays,
      errorBudgetUsedPercent,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
