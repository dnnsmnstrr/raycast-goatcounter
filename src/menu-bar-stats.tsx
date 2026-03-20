import { MenuBarExtra, getPreferenceValues, Icon, open } from "@raycast/api";
import { useFetch } from "@raycast/utils";
import { useMemo } from "react";

interface Preferences {
  apiToken: string;
  siteUrl: string;
  menuBarPeriod?: "today" | "24h" | "7d" | "30d";
}

interface TotalResponse {
  total: number;
  count: number; // For compatibility just in case
  total_unique: number;
}

export default function Command() {
  const preferences = getPreferenceValues<Preferences>();
  const siteUrl = preferences.siteUrl.replace(/\/$/, "");
  const period = preferences.menuBarPeriod ?? "today";

  const url = useMemo(() => {
    const start = new Date();
    if (period === "today") {
      start.setHours(0, 0, 0, 0);
    } else if (period === "24h") {
      start.setHours(start.getHours() - 24);
    } else if (period === "7d") {
      start.setDate(start.getDate() - 7);
    } else if (period === "30d") {
      start.setDate(start.getDate() - 30);
    }
    return `${siteUrl}/api/v0/stats/total?start=${encodeURIComponent(start.toISOString())}`;
  }, [siteUrl, period]);

  const { data, isLoading } = useFetch<TotalResponse>(url, {
    headers: {
      Authorization: `Bearer ${preferences.apiToken}`,
    },
  });

  const total = data?.total ?? data?.count ?? 0;
  const unique = data?.total_unique ?? 0;

  const title = useMemo(() => {
    if (isLoading) return "...";
    return `${total}`;
  }, [total, isLoading]);

  const periodLabel = useMemo(() => {
    switch (period) {
      case "today":
        return "Today";
      case "24h":
        return "Last 24h";
      case "7d":
        return "Last 7d";
      case "30d":
        return "Last 30d";
      default:
        return "Today";
    }
  }, [period]);

  return (
    <MenuBarExtra icon={Icon.Eye} title={title} tooltip={`Total views - ${periodLabel}`}>
      <MenuBarExtra.Section title={`Stats for ${periodLabel}`}>
        <MenuBarExtra.Item title="Total Page Views" subtitle={`${total}`} />
        {unique > 0 && <MenuBarExtra.Item title="Unique Visitors" subtitle={`${unique}`} />}
      </MenuBarExtra.Section>
      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Open Dashboard"
          icon={Icon.Globe}
          onAction={() => open(siteUrl)}
          shortcut={{ modifiers: ["cmd"], key: "o" }}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}
