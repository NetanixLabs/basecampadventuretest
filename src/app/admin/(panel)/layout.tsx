import { AdminNav, type NavGroup } from "@/components/admin/nav";
import { db } from "@/lib/admin/db";
import { can, requireUser } from "@/lib/admin/guards";
import { StepUpProvider } from "@/components/admin/step-up";
import { signOut } from "../(auth)/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const r = user;
  const [newEnquiries, newBookings] = can(r, "sales")
    ? await Promise.all([db.enquiry.count({ where: { status: "new" } }), db.booking.count({ where: { status: { in: ["requested", "awaiting_payment"] } } })])
    : [0, 0];

  const groups: NavGroup[] = [
    { label: "Overview", items: [{ href: "/", label: "Dashboard", icon: "LayoutDashboard" as const }, ...(can(r, "reports") ? [{ href: "/reports", label: "Sales dashboard", icon: "LineChart" as const }] : [])] },
    {
      label: "Customers",
      items: [
        ...(can(r, "sales") ? [{ href: "/bookings", label: "Bookings", icon: "CalendarCheck" as const, badge: newBookings }, { href: "/enquiries", label: "Enquiries", icon: "Inbox" as const, badge: newEnquiries }] : []),
        ...(can(r, "customers") ? [{ href: "/customers", label: "Customers", icon: "Contact" as const }] : []),
        ...(can(r, "receipts") ? [{ href: "/receipts", label: "Receipts & bills", icon: "Receipt" as const }] : []),
        ...(can(r, "sales") ? [{ href: "/discounts", label: "Discount codes", icon: "Percent" as const }, { href: "/subscribers", label: "Newsletter", icon: "Mail" as const }] : []),
      ],
    },
    ...(can(r, "operations")
      ? [{
          label: "Operations",
          items: [
            { href: "/departures", label: "Departures", icon: "Compass" as const },
            { href: "/calendar", label: "Calendar", icon: "CalendarRange" as const },
            { href: "/team-field", label: "Guides & porters", icon: "HardHat" as const },
            { href: "/agents", label: "Agents", icon: "Handshake" as const },
          ],
        }]
      : []),
    ...(can(r, "content")
      ? [{
          label: "Website",
          items: [
            { href: "/c/trips", label: "Trips", icon: "Mountain" as const },
            { href: "/c/posts", label: "Blog", icon: "BookOpen" as const },
            { href: "/c/pages", label: "Pages", icon: "FileText" as const },
            { href: "/c/destinations", label: "Destinations", icon: "MapPinned" as const },
            { href: "/c/activities", label: "Activities", icon: "Waypoints" as const },
            { href: "/c/offers", label: "Offers", icon: "Sparkles" as const },
            { href: "/reviews", label: "Reviews & videos", icon: "Star" as const },
            { href: "/c/team", label: "Team", icon: "Users" as const },
            { href: "/more", label: "More content", icon: "Tag" as const },
            { href: "/media", label: "Media library", icon: "ImageIcon" as const },
          ],
        }]
      : []),
    {
      label: "Growth",
      items: [
        ...(can(r, "content") ? [{ href: "/seo", label: "SEO health", icon: "Search" as const }, { href: "/backlinks", label: "Backlinks & broken links", icon: "Link2" as const }, { href: "/redirects", label: "Redirects", icon: "Waypoints" as const }] : []),
        ...(can(r, "email") ? [{ href: "/emails/compose", label: "Write an email", icon: "Send" as const }, { href: "/emails", label: "Email templates", icon: "Mail" as const }] : []),
      ],
    },
    {
      label: "System",
      items: [
        ...(can(r, "settings") ? [{ href: "/settings", label: "Settings", icon: "Settings" as const }] : []),
        ...(can(r, "users") ? [{ href: "/users", label: "Team accounts", icon: "Shield" as const }] : []),
        ...(can(r, "settings") ? [{ href: "/activity", label: "Activity log", icon: "BarChart3" as const }] : []),
      ],
    },
  ].filter((g) => g.items.length);

  return (
    <div className="min-h-dvh">
      <AdminNav groups={groups} user={{ name: user.name, email: user.email, role: user.role }} signOut={signOut} />
      {/* Content uses the full width beside the menu (capped on very wide screens); it can never push the page sideways. */}
      <div className="admin-shell min-w-0 overflow-x-clip lg:pl-64">
        <main className="admin-main mx-auto w-full min-w-0 max-w-[1680px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <StepUpProvider method={user.totpEnabled ? "code" : "password"}>{children}</StepUpProvider>
        </main>
      </div>
    </div>
  );
}
