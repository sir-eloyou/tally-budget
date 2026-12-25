import type { Metadata } from "next";
import { notFound } from "next/navigation";

import HomePage, { metadata as homeMetadata } from "@/lib/pages/home";
import LoginPage, { metadata as loginMetadata } from "@/lib/pages/login";
import SetupPage, { metadata as setupMetadata } from "@/lib/pages/setup";
import ForgotPasswordPage, {
  metadata as forgotPasswordMetadata,
} from "@/lib/pages/forgot-password";
import ResetPasswordPage, {
  metadata as resetPasswordMetadata,
} from "@/lib/pages/reset-password-confirm";
import ConfirmAccountPage, {
  metadata as confirmAccountMetadata,
} from "@/lib/pages/confirm-account";
import BudgetPage, { metadata as budgetMetadata } from "@/lib/pages/budget";
import TeamPage, { metadata as teamMetadata } from "@/lib/pages/team";
import NewActivityPage, {
  metadata as newActivityMetadata,
} from "@/lib/pages/activity-new";
import ActivityDetailPage, {
  generateMetadata as generateActivityMetadata,
} from "@/lib/pages/activity-detail";
import InvitePage, { metadata as inviteMetadata } from "@/lib/pages/invite";

export const dynamic = "force-dynamic";

interface CatchAllPageProps {
  params: Promise<{ slug?: string[] }>;
}

const STATIC_METADATA: Record<string, Metadata> = {
  "": homeMetadata,
  login: loginMetadata,
  setup: setupMetadata,
  "forgot-password": forgotPasswordMetadata,
  "reset-password/confirm": resetPasswordMetadata,
  "confirm-account": confirmAccountMetadata,
  budget: budgetMetadata,
  team: teamMetadata,
  "activities/new": newActivityMetadata,
  invite: inviteMetadata,
};

export async function generateMetadata({
  params,
}: CatchAllPageProps): Promise<Metadata> {
  const { slug } = await params;
  const sections = slug ?? [];

  if (
    sections.length === 2 &&
    sections[0] === "activities" &&
    sections[1] !== "new"
  ) {
    return generateActivityMetadata({
      params: Promise.resolve({ id: sections[1] }),
    });
  }

  const key = sections.join("/");
  return STATIC_METADATA[key] ?? {};
}

export default async function CatchAllPage({ params }: CatchAllPageProps) {
  const { slug } = await params;
  const sections = slug ?? [];

  if (sections.length === 0) return <HomePage />;

  const [first, second] = sections;

  if (sections.length === 1) {
    if (first === "login") return <LoginPage />;
    if (first === "setup") return <SetupPage />;
    if (first === "forgot-password") return <ForgotPasswordPage />;
    if (first === "confirm-account") return <ConfirmAccountPage />;
    if (first === "budget") return <BudgetPage />;
    if (first === "team") return <TeamPage />;
  }

  if (sections.length === 2) {
    if (first === "reset-password" && second === "confirm") {
      return <ResetPasswordPage />;
    }
    if (first === "activities" && second === "new") {
      return <NewActivityPage />;
    }
    if (first === "activities" && second) {
      return (
        <ActivityDetailPage params={Promise.resolve({ id: second })} />
      );
    }
    if (first === "invite" && second) {
      return <InvitePage params={Promise.resolve({ token: second })} />;
    }
  }

  notFound();
}
