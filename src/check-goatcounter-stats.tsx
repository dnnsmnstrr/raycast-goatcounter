import { List, getPreferenceValues, Icon, ActionPanel, Action, showToast, Toast } from "@raycast/api";
import { useFetch } from "@raycast/utils";
import { useMemo, useState } from "react";

interface Preferences {
  apiToken: string;
  siteUrl: string;
}

interface SiteResponse {
  sites: Array<{
    id: number;
    code: string;
    link_domain: string;
  }>;
}

interface Hit {
  path: string;
  path_id: string;
  title: string;
  event: boolean;
  count: number;
  count_unique: number;
}

interface StatsResponse {
  hits: Hit[];
  total: number;
  total_unique: number;
}

const periods = [
  { title: "Last 24 Hours", value: "24h" },
  { title: "Last 7 Days", value: "7d" },
  { title: "Last 30 Days", value: "30d" },
  { title: "Last 365 Days", value: "365d" },
];

export default function Command() {
  const preferences = getPreferenceValues<Preferences>();
  const siteUrl = useMemo(() => preferences.siteUrl.replace(/\/$/, ""), [preferences.siteUrl]);
  const [period, setPeriod] = useState("30d");

  function getStart(period: string) {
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
    return encodeURIComponent(start.toISOString().split('T')[0]);
  }

  const startParam = useMemo(() => getStart(period), [period])

  const url = useMemo(() => {
    let query = "";
    if (period === "24h") {
      const yesterday = new Date();
      yesterday.setHours(yesterday.getHours() - 24);
      query = `start=${encodeURIComponent(yesterday.toISOString())}`;
    } else if (period === "7d") {
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 7);
      query = `start=${encodeURIComponent(lastWeek.toISOString())}`;
    } else if (period === "30d") {
      const lastMonth = new Date();
      lastMonth.setDate(lastMonth.getDate() - 30);
      query = `start=${encodeURIComponent(lastMonth.toISOString())}`;
    } else if (period === "365d") {
      const lastYear = new Date();
      lastYear.setFullYear(lastYear.getFullYear() - 1);
      query = `start=${encodeURIComponent(lastYear.toISOString())}`;
    }
    return query ? `${siteUrl}/api/v0/stats/hits?${query}` : `${siteUrl}/api/v0/stats/hits`;
  }, [siteUrl, period]);

  const sitesUrl = useMemo(() => `${siteUrl}/api/v0/sites`, [siteUrl]);

  const { data: siteData } = useFetch<SiteResponse>(sitesUrl, {
    headers: {
      Authorization: `Bearer ${preferences.apiToken}`,
    },
  });

  const linkDomain = siteData?.sites?.[0]?.link_domain;

  const { data, isLoading } = useFetch<StatsResponse>(url, {
    headers: {
      Authorization: `Bearer ${preferences.apiToken}`,
    },
    onError(error: Error) {
      showToast({
        style: Toast.Style.Failure,
        title: "Could not fetch stats",
        message: error.message,
      });
    },
  });

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Filter pages..."
      navigationTitle="GoatCounter Stats"
      searchBarAccessory={
        <List.Dropdown tooltip="Select Period" storeValue onChange={(newValue: string) => setPeriod(newValue)}>
          {periods.map((p) => (
            <List.Dropdown.Item key={p.value} title={p.title} value={p.value} />
          ))}
        </List.Dropdown>
      }
    >
      <List.Section
        title="Overview"
        subtitle={
          data
            ? `Total: ${data.total} views${data.total_unique !== undefined ? ` (${data.total_unique} unique)` : ""}`
            : ""
        }
      >
        {data?.hits?.map((hit: Hit) => {
          const accessories = [
            {
              text: `${hit.count}`,
              tooltip: "Total Views",
              icon: Icon.Eye,
            },
          ];

          if (hit.count_unique !== undefined && hit.count_unique !== null) {
            accessories.push({
              text: `${hit.count_unique}`,
              tooltip: "Unique Visitors",
              icon: Icon.Person,
            });
          }

          return (
            <List.Item
              key={hit.path}
              title={hit.path}
              subtitle={hit.title}
              icon={hit.event ? Icon.Bolt : Icon.Document}
              accessories={accessories}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser title="Open in Dashboard" url={`${siteUrl}?showrefs=${hit.path_id}&period-start=${startParam}&period-end=${new Date().toISOString().split('T')[0]}`} />
                  <Action.CopyToClipboard title="Copy Path" content={hit.path} />
                  <Action.OpenInBrowser title="Open Page" url={`https://${linkDomain}${hit.path}`} />
                </ActionPanel>
              }
            />
          );
        })}
      </List.Section>
    </List>
  );
}
