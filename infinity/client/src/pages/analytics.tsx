import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, MapPin, Globe, Heart, Loader2, Clock } from "lucide-react";
import { AskICEButton } from "@/components/ask-ice-button";


interface UserStats {
  totalUsers: number;
  activeToday: number;
  locationBreakdown: { country: string; count: number }[];
  localeBreakdown: { locale: string; count: number }[];
  interestBreakdown: { interest: string; count: number }[];
}

interface UserRecord {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  profileImageUrl: string | null;
  locale: string | null;
  timezone: string | null;
  country: string | null;
  city: string | null;
  interests: string[] | null;
  loginCount: number | null;
  lastLoginAt: string | null;
  createdAt: string | null;
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatRelative(dateStr: string | null, neverLabel: string) {
  if (!dateStr) return neverLabel;
  const d = new Date(dateStr);
  try {
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
    const diffMs = Date.now() - d.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return rtf.format(-diffSec, "second");
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return rtf.format(-diffMin, "minute");
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return rtf.format(-diffH, "hour");
    const diffD = Math.floor(diffH / 24);
    return rtf.format(-diffD, "day");
  } catch {
    return formatDate(dateStr) || neverLabel;
  }
}

function StatCard({ icon: Icon, label, value, sub }: { icon: any; label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-5 space-y-2">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold leading-none mt-0.5" data-testid={`text-stat-${label.toLowerCase().replace(/\s/g, "-")}`}>{value}</p>
        </div>
      </div>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}

function BreakdownList({ items, emptyLabel, type }: { items: { label: string; count: number }[]; emptyLabel: string; type: string }) {
  if (!items.length) {
    return <p className="text-sm text-muted-foreground py-4 text-center">{emptyLabel}</p>;
  }
  const maxCount = Math.max(...items.map((i) => i.count));
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3" data-testid={`row-${type}-${item.label}`}>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-sm font-medium truncate">{item.label}</span>
              <Badge variant="secondary" className="shrink-0">{item.count}</Badge>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${(item.count / maxCount) * 100}%` }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Analytics() {
  const { t } = useTranslation();

  const { data: stats, isLoading: statsLoading } = useQuery<UserStats>({
    queryKey: ["/api/analytics/users"],
  });

  const { data: userList, isLoading: usersLoading } = useQuery<UserRecord[]>({
    queryKey: ["/api/analytics/users/list"],
  });

  if (statsLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const locationItems = (stats?.locationBreakdown || []).map((l) => ({ label: l.country, count: l.count }));
  const localeItems = (stats?.localeBreakdown || []).map((l) => ({ label: l.locale, count: l.count }));
  const interestItems = (stats?.interestBreakdown || []).map((i) => ({ label: i.interest, count: i.count }));

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold" data-testid="text-analytics-title">
            {t("analytics.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("analytics.subtitle")}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <StatCard icon={Users} label={t("analytics.totalUsers")} value={stats?.totalUsers ?? 0} />
          <StatCard icon={Clock} label={t("analytics.activeToday")} value={stats?.activeToday ?? 0} />
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <Card className="p-5" data-testid="card-locations">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
              <MapPin className="w-4 h-4 text-primary" />
              {t("analytics.locations")}
            </h3>
            <BreakdownList items={locationItems} emptyLabel={t("analytics.noLocations")} type="location" />
          </Card>

          <Card className="p-5" data-testid="card-locales">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
              <Globe className="w-4 h-4 text-primary" />
              {t("analytics.locales")}
            </h3>
            <BreakdownList items={localeItems} emptyLabel={t("analytics.noLocales")} type="locale" />
          </Card>

          <Card className="p-5" data-testid="card-interests">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
              <Heart className="w-4 h-4 text-primary" />
              {t("analytics.interests")}
            </h3>
            <BreakdownList items={interestItems} emptyLabel={t("analytics.noInterests")} type="interest" />
          </Card>
        </div>

        <Card className="p-5" data-testid="card-user-list">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-primary" />
            {t("analytics.userList")}
          </h3>
          {!userList?.length ? (
            <p className="text-sm text-muted-foreground py-4 text-center">{t("analytics.noUsers")}</p>
          ) : (
            <div className="space-y-3">
              {userList.map((user) => {
                const initials = [user.firstName?.[0], user.lastName?.[0]].filter(Boolean).join("").toUpperCase() || "?";
                return (
                  <div
                    key={user.id}
                    className="flex items-start gap-3 p-3 rounded-md bg-muted/30"
                    data-testid={`row-user-${user.id}`}
                  >
                    <Avatar className="w-9 h-9 shrink-0">
                      <AvatarImage src={user.profileImageUrl || undefined} />
                      <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-sm font-medium">
                          {[user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "Unknown"}
                        </span>
                        {user.country && (
                          <Badge variant="outline" className="text-[10px]">{user.country}{user.city ? ` - ${user.city}` : ""}</Badge>
                        )}
                        {user.locale && (
                          <Badge variant="secondary" className="text-[10px]">{user.locale}</Badge>
                        )}
                      </div>
                      {user.email && (
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                      )}
                      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                        <span>{t("analytics.loginCount")}: {user.loginCount ?? 0}</span>
                        <span>{t("analytics.lastLogin")}: {formatRelative(user.lastLoginAt, t("analytics.never"))}</span>
                        <span>{t("analytics.joined")}: {formatDate(user.createdAt) || t("analytics.never")}</span>
                        {user.timezone && <span>{user.timezone}</span>}
                      </div>
                      {user.interests && user.interests.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {user.interests.map((interest) => (
                            <Badge key={interest} variant="outline" className="text-[10px]">
                              {interest}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
      <AskICEButton promptAr="حلل بيانات المستخدمين وأظهر الرؤى" promptEn="Analyze user data and show insights" />
    </div>
  );
}
