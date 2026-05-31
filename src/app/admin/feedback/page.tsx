import { prisma } from "@/lib/db/prisma";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  const entries = await prisma.feedbackEntry.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { email: true, name: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Фидбек</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {entries.length} {entries.length === 1 ? "запись" : "записей"}
        </p>
      </div>

      {entries.length === 0 ? (
        <p className="text-muted-foreground text-sm">Пожеланий пока нет.</p>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => {
            const author = entry.user
              ? (entry.user.name ?? entry.user.email)
              : "гость";
            const email = entry.user?.email ?? null;

            return (
              <div
                key={entry.id}
                className="rounded-lg border border-border bg-card px-5 py-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
                  <span>
                    <span className="font-medium text-foreground">{author}</span>
                    {email && author !== email && (
                      <span className="ml-1">({email})</span>
                    )}
                    {!entry.user && (
                      <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                        гость
                      </span>
                    )}
                  </span>
                  <time dateTime={entry.createdAt.toISOString()}>
                    {format(entry.createdAt, "d MMM yyyy, HH:mm", { locale: ru })}
                  </time>
                </div>
                <p className="text-sm whitespace-pre-wrap">{entry.message}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
