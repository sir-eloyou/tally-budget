import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  PiggyBank,
  Plus,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ProgressBar } from "@/components/ProgressBar";
import { ActivityCategoryIcon, categorySlug } from "@/components/categoryMeta";
import { currencyName } from "@/lib/currency";
import {
  listVisibleActivitySummaries,
  overallTotals,
  type CurrencyTotals,
} from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { currentYear, findOrgBudgetSummary } from "@/lib/budget";
import { getDb } from "@/lib/db";
import {
  formatCurrency,
  formatDateRange,
  formatPercent,
} from "@/lib/format";
import {
  ACTIVITY_STATUS_LABELS,
  DEFAULT_CURRENCY,
} from "@/lib/types";

export const metadata: Metadata = {
  title: "Activities",
};

export const dynamic = "force-dynamic";

const MOMENTS = [
  {
    src: "/images/meetinghouse.jpg",
    alt: "A red-brick Latter-day Saint meetinghouse with a white steeple on a sunny morning",
    tag: "Meetinghouse",
    title: "Sunday at the chapel",
    caption:
      "A place for sacrament meeting, classes, and midweek gatherings of the ward family.",
  },
  {
    src: "/images/ward-picnic.jpg",
    alt: "Friends and families sharing a potluck meal together at long outdoor tables",
    tag: "Fellowship",
    title: "Potluck on the lawn",
    caption:
      "Simple food, shared tables, and time to visit with the whole ward.",
  },
  {
    src: "/images/helping-hands.jpg",
    alt: "Volunteers in Helping Hands shirts standing together with bags of collected litter in the mountains",
    tag: "Service",
    title: "Helping Hands day",
    caption:
      "Members in yellow vests serving side by side in the community.",
  },
  {
    src: "/images/youth-camp.jpg",
    alt: "Youth and leaders gathered around a campfire beside a tent in the woods",
    tag: "Youth",
    title: "Campfire at youth camp",
    caption:
      "Testimony, songs, and s'mores under the stars at summer camp.",
  },
  {
    src: "/images/relief-society.jpg",
    alt: "Women gathered in a large hall folding blankets and assembling service kits",
    tag: "Sisterhood",
    title: "Serving side by side",
    caption:
      "Women of all ages gathering to fold blankets and prepare care kits.",
  },
  {
    src: "/images/planting-day.jpg",
    alt: "Two Helping Hands volunteers in yellow vests planting shrubs and trees",
    tag: "Service",
    title: "Planting day",
    caption:
      "Sprucing up a memorial garden together at Camp Pendleton.",
  },
] as const;

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  featured = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
  tone: "forest" | "clay" | "lime";
  featured?: boolean;
}) {
  return (
    <div className={`stat-card stat-${tone} ${featured ? "stat-featured" : ""}`}>
      <span className="stat-icon" aria-hidden="true">
        <Icon size={21} strokeWidth={2.1} />
      </span>
      <div className="stat-copy">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        <span className="stat-hint">{hint}</span>
      </div>
    </div>
  );
}

export default async function HomePage() {
  await connection();
  const user = await requireUser();
  const db = await getDb();
  const activities = listVisibleActivitySummaries(db, user);

  const isMember = user.role === "member";
  const isLeader = user.role === "leader" && user.organization !== null;
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
  const wardCurrency = ward?.currency ?? DEFAULT_CURRENCY;
  const year = currentYear();

  const orgSummary =
    isLeader && user.organization
      ? findOrgBudgetSummary(db, user.organization, year, wardCurrency, user.wardId)
      : null;
  const hasAllocation =
    orgSummary !== null && orgSummary.allocatedCents !== null;

  const totalsGroups = overallTotals(activities);
  const totalsToShow: CurrencyTotals[] =
    totalsGroups.length > 0
      ? totalsGroups
      : [
          {
            currency: wardCurrency,
            budgetCents: 0,
            spentCents: 0,
            pendingCents: 0,
            remainingCents: 0,
            receiptCount: 0,
            activityCount: 0,
          },
        ];
  const showWardTotals = !isMember && !hasAllocation && (!isLeader || activities.length > 0);

  return (
    <div className="container page">
      <section className="hero">
        <div className="hero-copy">
          {isMember ? (
            <>
              <span className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Ward and auxiliary activities
              </span>
              <h1>
                See what&apos;s happening
                <br />
                <em>in the ward.</em>
              </h1>
              <p>
                Browse the activities the ward and its auxiliaries are
                planning. Budget details, expenses, and receipts stay private
                to ward leadership.
              </p>
            </>
          ) : (
            <>
              <span className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                {isLeader ? `${user.organization} activities` : "For ward and auxiliary activity leaders"}
              </span>
              <h1>
                Spend with a plan.
                <br />
                <em>Back it up</em> with receipts.
              </h1>
              <p>
                Plan a Latter-day Saint ward or auxiliary activity, set a budget,
                and log every expense with its receipt attached. No receipt, no
                entry — so the bishopric and ward clerk always know exactly where
                the budget went.
              </p>
            </>
          )}
          <div className="hero-actions">
            {!isMember ? (
              <Link href="/activities/new" className="button button-primary button-large">
                <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                Plan an activity
              </Link>
            ) : null}
            {activities.length > 0 ? (
              <a href="#activities" className="button button-ghost button-large">
                View activities
                <ArrowDown size={17} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="hero-blob" />
          <div className="receipt-sheet">
            <div className="receipt-paper">
              <div className="receipt-head">
                <span className="receipt-logo">
                  <ReceiptText size={15} strokeWidth={2.6} />
                  TALLY
                </span>
                <span className="receipt-no">NO. 0042</span>
              </div>
              <div className="receipt-rule" />
              <p className="receipt-activity">Ward summer picnic</p>
              <div className="receipt-row">
                <span>Burgers &amp; buns</span>
                <span>$86.40</span>
              </div>
              <div className="receipt-row">
                <span>Salads &amp; sides</span>
                <span>$42.00</span>
              </div>
              <div className="receipt-row">
                <span>Paper goods</span>
                <span>$24.60</span>
              </div>
              <div className="receipt-rule receipt-rule-dashed" />
              <div className="receipt-row receipt-total">
                <span>Total logged</span>
                <span>$153.00</span>
              </div>
              <div className="receipt-row receipt-budget">
                <span>Budget</span>
                <span>$250.00</span>
              </div>
              <div className="receipt-proof">
                <span className="receipt-check">
                  <Check size={13} strokeWidth={3.2} />
                </span>
                <div>
                  <strong>Receipt attached</strong>
                  <span>Proof on file for every line</span>
                </div>
              </div>
              <div className="receipt-barcode" />
            </div>
          </div>

          <div className="hero-float">
            <span className="hero-float-icon">
              <ReceiptText size={18} strokeWidth={2.3} />
            </span>
            <div>
              <strong>3 / 3 receipts</strong>
              <span>100% backed by proof</span>
            </div>
          </div>
        </div>
      </section>

      {hasAllocation && orgSummary && user.organization ? (
        <div className="totals-group">
          <span className="totals-group-label">
            {user.organization} · {year} budget allocation
          </span>
          <section
            className="totals-grid"
            aria-label={`${user.organization} ${year} budget allocation`}
          >
            <StatCard
              icon={Wallet}
              label="Total allocated"
              value={formatCurrency(orgSummary.allocatedCents ?? 0, orgSummary.currency)}
              hint={`${user.organization} · ${year} allocation`}
              tone="forest"
              featured
            />
            <StatCard
              icon={ReceiptText}
              label="Total spent"
              value={formatCurrency(orgSummary.spentCents, orgSummary.currency)}
              hint={
                orgSummary.pendingCents > 0
                  ? `${formatCurrency(orgSummary.pendingCents, orgSummary.currency)} awaiting verification`
                  : `${orgSummary.activityCount} ${orgSummary.activityCount === 1 ? "activity" : "activities"} in ${year}`
              }
              tone="clay"
            />
            <StatCard
              icon={PiggyBank}
              label={
                orgSummary.allocatedCents !== null &&
                orgSummary.spentCents > orgSummary.allocatedCents
                  ? "Over allocation"
                  : "Left to spend"
              }
              value={formatCurrency(
                Math.abs((orgSummary.allocatedCents ?? 0) - orgSummary.spentCents),
                orgSummary.currency,
              )}
              hint={`Allocated minus verified spending`}
              tone={
                orgSummary.allocatedCents !== null &&
                orgSummary.spentCents > orgSummary.allocatedCents
                  ? "clay"
                  : "lime"
              }
            />
          </section>
        </div>
      ) : null}

      {showWardTotals
        ? totalsToShow.map((totals) => {
            const leftTone: "clay" | "lime" =
              totals.remainingCents < 0 ? "clay" : "lime";
            const currencyLabel = `${currencyName(totals.currency)} (${totals.currency})`;
            return (
              <div className="totals-group" key={totals.currency}>
                {totalsToShow.length > 1 ? (
                  <span className="totals-group-label">{currencyLabel}</span>
                ) : null}
                <section
                  className="totals-grid"
                  aria-label={`${currencyLabel} totals`}
                >
                  <StatCard
                    icon={Wallet}
                    label={isLeader ? "Total budgeted" : "Total budgeted"}
                    value={formatCurrency(totals.budgetCents, totals.currency)}
                    hint={
                      totals.activityCount === 0
                        ? "No activities yet"
                        : `${totals.activityCount} ${totals.activityCount === 1 ? "activity" : "activities"} on the books`
                    }
                    tone="forest"
                    featured
                  />
                  <StatCard
                    icon={ReceiptText}
                    label="Total spent"
                    value={formatCurrency(totals.spentCents, totals.currency)}
                    hint={
                      totals.pendingCents > 0
                        ? `${totals.receiptCount} ${totals.receiptCount === 1 ? "receipt" : "receipts"} on file · ${formatCurrency(totals.pendingCents, totals.currency)} pending`
                        : `${totals.receiptCount} ${totals.receiptCount === 1 ? "receipt" : "receipts"} on file`
                    }
                    tone="clay"
                  />
                  <StatCard
                    icon={PiggyBank}
                    label={totals.remainingCents < 0 ? "Over budget" : "Left to spend"}
                    value={formatCurrency(Math.abs(totals.remainingCents), totals.currency)}
                    hint={
                      isLeader
                        ? `Across ${user.organization} activities`
                        : "Across all ward activities"
                    }
                    tone={leftTone}
                  />
                </section>
              </div>
            );
          })
        : null}

      <section
        className="moments-section"
        aria-labelledby="moments-heading"
      >
        <div className="section-heading">
          <div>
            <span className="eyebrow">Life in the ward</span>
            <h2 id="moments-heading">Church and activity moments</h2>
            <p className="moments-intro">
              A glimpse of the fellowship, service, and fun your activity
              budget makes possible — from Sunday at the meetinghouse to
              Helping Hands projects and summer youth camp.
            </p>
          </div>
        </div>
        <div className="moments-grid">
          {MOMENTS.map((moment) => (
            <figure key={moment.src} className="moment-card">
              <div className="moment-photo">
                <span className="moment-tag">{moment.tag}</span>
                <Image
                  src={moment.src}
                  alt={moment.alt}
                  width={1200}
                  height={900}
                  sizes="(max-width: 620px) 100vw, (max-width: 1024px) 50vw, 25vw"
                />
              </div>
              <figcaption className="moment-caption">
                <h3>{moment.title}</h3>
                <p>{moment.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="moments-credit">
          Photos via Wikimedia Commons and Flickr: &ldquo;Sapulpa, Oklahoma
          LDS Chapel&rdquo; and &ldquo;LDS Chapel&rdquo; by mbush_utah (CC BY
          2.0); &ldquo;Potluck with Friends&rdquo; by San Bernardino National
          Forest (public domain); &ldquo;MAINS SERVIABLES 2008&rdquo; by
          MTPICHON (public domain); &ldquo;Campfire in Greenbelt Park&rdquo;
          by NPS (public domain); &ldquo;BYU Women&apos;s Conference
          service&rdquo; by Ben P L (CC BY-SA 2.0); &ldquo;USMC-120428-M-6457B-001&rdquo;
          by Cpl. Michelle S. Brinn, USMC (public domain).
        </p>
      </section>

      <section id="activities" className="activities-section" aria-labelledby="activities-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              {isLeader ? `${user.organization} activities` : "Ward & auxiliary activities"}
            </span>
            <h2 id="activities-heading">
              {isMember ? "What the ward is planning" : "Where the budget is going"}
            </h2>
          </div>
          {!isMember && activities.length > 0 ? (
            <Link href="/activities/new" className="button button-secondary">
              <Plus size={17} strokeWidth={2.5} aria-hidden="true" />
              New activity
            </Link>
          ) : null}
        </div>

        {activities.length === 0 ? (
          <div className="empty-board">
            <span className="empty-icon" aria-hidden="true">
              <ReceiptText size={30} strokeWidth={2.1} />
            </span>
            <h3>
              {isMember
                ? "No ward activities yet"
                : isLeader
                  ? `No ${user.organization} activities yet`
                  : "No ward activities yet"}
            </h3>
            <p>
              {isMember
                ? "No activities have been posted yet. Check back soon to see what the ward and its auxiliaries are planning."
                : isLeader
                  ? `Start with the next ${user.organization} activity you're planning. Set a budget within your allocation, then log expenses with receipts as you go.`
                  : "Start with the next ward or auxiliary activity you're planning — a picnic, a service project, youth camp, or a Relief Society night. Then log expenses as you go — each one needs a receipt before it's accepted."}
            </p>
            {!isMember ? (
              <>
                <Link href="/activities/new" className="button button-primary button-large">
                  <Plus size={18} strokeWidth={2.6} aria-hidden="true" />
                  Plan your first activity
                </Link>
                <div className="empty-steps" aria-label="How it works">
                  <span>
                    <b>1</b> Set a budget
                  </span>
                  <span>
                    <b>2</b> Get it approved
                  </span>
                  <span>
                    <b>3</b> Log expenses with receipts
                  </span>
                </div>
              </>
            ) : null}
          </div>
        ) : (
          <div className="activity-grid">
            {activities.map((activity) => {
              const isOver = activity.remainingCents < 0;
              return (
                <Link
                  key={activity.id}
                  href={`/activities/${activity.id}`}
                  className={`activity-card ${isMember ? "activity-card-member" : ""}`}
                >
                  <div className="activity-card-top">
                    <div className="activity-card-pills">
                      <span
                        className={`category-pill cat-${categorySlug(activity.category)}`}
                      >
                        <ActivityCategoryIcon category={activity.category} />
                        {activity.category}
                      </span>
                      <span
                        className={`status-pill activity-status status-${activity.status}`}
                      >
                        {ACTIVITY_STATUS_LABELS[activity.status]}
                      </span>
                    </div>
                    <span className="activity-card-arrow" aria-hidden="true">
                      <ArrowUpRight size={19} />
                    </span>
                  </div>

                  <div className="activity-card-copy">
                    <h3>{activity.name}</h3>
                    <p className={activity.description ? "" : "is-placeholder"}>
                      {activity.description || "No description added."}
                    </p>
                  </div>

                  <span className="card-dates">
                    <CalendarDays size={14} aria-hidden="true" />
                    {formatDateRange(activity.startDate, activity.endDate)}
                  </span>

                  {!isMember ? (
                    <>
                      <div className="activity-progress">
                        <div className="progress-label">
                          <span>
                            Spent{" "}
                            <strong>
                              {formatCurrency(activity.spentCents, activity.currency)}
                            </strong>
                          </span>
                          <span>
                            of {formatCurrency(activity.budgetCents, activity.currency)}
                          </span>
                        </div>
                        <ProgressBar percent={activity.percentUsed} over={isOver} />
                        <div className="progress-foot">
                          <span>
                            {formatPercent(activity.percentUsed)} used
                            {activity.pendingCents > 0
                              ? ` · ${formatCurrency(activity.pendingCents, activity.currency)} pending`
                              : ""}
                          </span>
                          <span className={isOver ? "text-danger" : ""}>
                            {isOver
                              ? `${formatCurrency(-activity.remainingCents, activity.currency)} over`
                              : `${formatCurrency(activity.remainingCents, activity.currency)} left`}
                          </span>
                        </div>
                      </div>

                      <div className="activity-card-foot">
                        <span>
                          <ReceiptText size={15} aria-hidden="true" />
                          {activity.currency} ·{" "}
                          {activity.receiptCount === 0
                            ? "No receipts yet"
                            : `${activity.receiptCount} ${activity.receiptCount === 1 ? "receipt" : "receipts"} on file`}
                        </span>
                        <span className="view-link">
                          View activity
                          <ArrowRight size={15} aria-hidden="true" />
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="activity-card-foot">
                      <span>
                        <CalendarDays size={15} aria-hidden="true" />
                        {ACTIVITY_STATUS_LABELS[activity.status]}
                      </span>
                      <span className="view-link">
                        View activity
                        <ArrowRight size={15} aria-hidden="true" />
                      </span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
