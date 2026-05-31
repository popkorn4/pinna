import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "Пользовательское соглашение — Pinna",
  description: "Условия использования сервиса Pinna.",
};

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-base">
        {n}. {title}
      </h2>
      <div className="text-sm text-muted-foreground leading-relaxed space-y-2">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-brand mb-2">Правовые документы</p>
        <h1 className="font-display text-3xl sm:text-4xl mb-1">Пользовательское соглашение</h1>
        <p className="text-muted-foreground text-sm">
          Условия использования сервиса {LEGAL.appName}. Редакция от {LEGAL.revisedAt}.
        </p>
      </div>

      <div className="space-y-7">
        <Section n={1} title="Принятие условий">
          <p>
            Используя сервис {LEGAL.appName} ({LEGAL.appUrl}), вы соглашаетесь с настоящим
            Пользовательским соглашением. Если вы не согласны с условиями — не используйте сервис.
          </p>
          <p>
            Вопросы оплаты, тарифов и возврата денежных средств регулируются{" "}
            <Link href="/legal/offer" className="underline underline-offset-2 hover:text-foreground">
              Публичной офертой
            </Link>
            .
          </p>
        </Section>

        <Section n={2} title="Правила использования">
          <p>Пользователю запрещается:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>
              использовать сервис для распространения незаконного контента, спама или вредоносного
              программного обеспечения;
            </li>
            <li>
              предпринимать попытки несанкционированного доступа к инфраструктуре сервиса или
              аккаунтам других пользователей;
            </li>
            <li>
              воспроизводить, копировать или перепродавать любую часть сервиса без письменного
              разрешения Оператора;
            </li>
            <li>
              создавать нагрузку, несоразмерную обычному использованию (боты, парсинг, DDoS).
            </li>
          </ul>
        </Section>

        <Section n={3} title="Аккаунт пользователя">
          <p>
            Пользователь несёт ответственность за сохранность своих учётных данных и за все
            действия, выполненные через его аккаунт. При подозрении на компрометацию аккаунта
            необходимо незамедлительно сообщить на {LEGAL.email}.
          </p>
          <p>
            Оператор вправе приостановить или удалить аккаунт в случае нарушения настоящего
            соглашения.
          </p>
        </Section>

        <Section n={4} title="Интеллектуальная собственность">
          <p>
            Все права на сервис, его дизайн и исходный код принадлежат Оператору. Контент,
            создаваемый пользователем в сервисе (доски, карточки, тексты), остаётся
            собственностью пользователя.
          </p>
          <p>
            Пользователь предоставляет Оператору неисключительное право на хранение и обработку
            пользовательского контента исключительно в целях оказания услуги.
          </p>
        </Section>

        <Section n={5} title="Изменение и прекращение услуги">
          <p>
            Оператор вправе изменять или прекращать функциональность сервиса с уведомлением
            пользователей не менее чем за 30 (тридцать) дней.
          </p>
        </Section>

        <Section n={6} title="Применимое право">
          <p>
            Соглашение регулируется законодательством Российской Федерации. Споры
            разрешаются путём переговоров; при недостижении согласия — в суде по месту
            нахождения Оператора.
          </p>
        </Section>

        <Section n={7} title="Контакты">
          <p>
            По вопросам, связанным с настоящим соглашением, обращайтесь: {LEGAL.email}.
          </p>
        </Section>
      </div>

      <p className="text-xs text-muted-foreground border-t border-border/60 pt-6">
        Редакция от {LEGAL.revisedAt}. Актуальная версия:{" "}
        {LEGAL.appUrl}/legal/terms.
      </p>
    </div>
  );
}
