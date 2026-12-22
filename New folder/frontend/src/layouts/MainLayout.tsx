import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import {
  BarChart3,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Crown,
  HelpCircle,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Star,
  Users,
  X,
  UserCog,
  CalendarDays,
  CalendarCheck,
  Megaphone,
  Gauge,
  UserCheck,
  Award,
  FolderKanban,
  GitBranch,
  CheckSquare,
  ListTodo,
  FileText,
  Rocket,
  Layers,
  MessageSquare,
  Ticket,
  Target,
  ClipboardList,
  Workflow,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import STATICPATHS from "../utils/STATICPATHS";

declare global {
  interface Window {
    Razorpay?: new (options: any) => {
      open: () => void;
      on: (event: string, callback: (response: any) => void) => void;
    };
  }
}

const API_BASE_URL = (
  import.meta as ImportMeta & {
    env: { VITE_API_URL: string };
  }
).env.VITE_API_URL;

const PAYMENT_BASE_URL = `${API_BASE_URL}/worksphere/api/v1/payments`;

type Role = "owner" | "admin" | "hr" | "developer" | "sales" | "marketing";

type MenuItem = {
  icon: LucideIcon;
  label: string;
  path: string;
};

type MenuSection = {
  title: string;
  items: MenuItem[];
  roles: Role[];
};

// ============================================
// RAZORPAY HELPERS
// ============================================

const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    ) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener(
        "load",
        () => resolve(!!window.Razorpay),
        { once: true },
      );

      existingScript.addEventListener("error", () => resolve(false), {
        once: true,
      });

      return;
    }

    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;

    script.onload = () => resolve(!!window.Razorpay);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};

// ============================================
// SIDEBAR CONFIGURATION
// ============================================

const ALL_ROLES: Role[] = [
  "owner",
  "admin",
  "hr",
  "developer",
  "sales",
  "marketing",
];

const OWNER_ADMIN: Role[] = ["owner", "admin"];

const MENU_SECTIONS: MenuSection[] = [
  // 1. Workspace
  {
    title: "Workspace",
    roles: ["owner", "developer"],
    items: [
      {
        icon: ListTodo,
        label: "Todos",
        path: STATICPATHS.todo,
      },
    ],
  },

  // 2. People & HR
  {
    title: "People & HR",
    roles: ["owner", "admin", "hr"],
    items: [
      {
        icon: Users,
        label: "Members",
        path: STATICPATHS.members,
      },
      {
        icon: UserCog,
        label: "Teams",
        path: STATICPATHS.teams,
      },
      {
        icon: CalendarDays,
        label: "Leave",
        path: STATICPATHS.leave,
      },
      {
        icon: CalendarCheck,
        label: "Requests",
        path: STATICPATHS.requests,
      },
      {
        icon: BriefcaseBusiness,
        label: "Jobs",
        path: STATICPATHS.jobs,
      },
      {
        icon: Users,
        label: "HR",
        path: STATICPATHS.hr,
      },
    ],
  },

  // 3. Business
  {
    title: "Business",
    roles: ["owner", "admin"],
    items: [
      {
        icon: Gauge,
        label: "Sales",
        path: STATICPATHS.sales,
      },
      {
        icon: Megaphone,
        label: "Marketing",
        path: STATICPATHS.marketing,
      },
    ],
  },

  // 4. Sales Management
  {
    title: "Sales Management",
    roles: ["sales"],
    items: [
      {
        icon: Target,
        label: "Leads",
        path: STATICPATHS.leads,
      },
      {
        icon: UserCheck,
        label: "Assign / Reassign",
        path: STATICPATHS.assignReassign,
      },
      {
        icon: BarChart3,
        label: "Sales Analytics",
        path: STATICPATHS.salesAnalytics,
      },
      {
        icon: Award,
        label: "Performance",
        path: STATICPATHS.performance,
      },
    ],
  },

  // 5. Marketing Management
  {
    title: "Marketing Management",
    roles: ["marketing"],
    items: [
      {
        icon: Workflow,
        label: "Campaigns",
        path: STATICPATHS.campaigns,
      },
      {
        icon: BarChart3,
        label: "Campaign Analytics",
        path: STATICPATHS.campaignAnalytics,
      },
      {
        icon: Layers,
        label: "Campaign Details",
        path: STATICPATHS.campaignDetails,
      },
    ],
  },

  // 6. Development
  {
    title: "Development",
    roles: ["owner", "developer"],
    items: [
      {
        icon: FolderKanban,
        label: "Projects",
        path: STATICPATHS.projects,
      },
      {
        icon: GitBranch,
        label: "Sprints",
        path: STATICPATHS.sprints,
      },
      {
        icon: ClipboardList,
        label: "Tasks",
        path: STATICPATHS.tasks,
      },
      {
        icon: FileText,
        label: "Documents",
        path: STATICPATHS.documents,
      },
      {
        icon: Rocket,
        label: "Releases",
        path: STATICPATHS.releases,
      },
    ],
  },

  // 7. Communication
  {
    title: "Communication",
    roles: ["owner", "hr"],
    items: [
      {
        icon: Megaphone,
        label: "Announcements",
        path: STATICPATHS.announcements,
      },
    ],
  },

  // Messaging is available to owner.
  {
    title: "Communication",
    roles: ["owner"],
    items: [
      {
        icon: MessageSquare,
        label: "Messaging",
        path: STATICPATHS.chat,
      },
    ],
  },

  // 8. Support
  {
    title: "Support & Operations",
    roles: ["owner"],
    items: [
      {
        icon: Ticket,
        label: "Tickets",
        path: STATICPATHS.tickets,
      },
    ],
  },

  // 9. Administration
  {
    title: "Administration",
    roles: ["owner"],
    items: [
      {
        icon: Settings,
        label: "Settings",
        path: STATICPATHS.settings,
      },
    ],
  },
];

const getRoleMenus = (role: string): MenuSection[] => {
  const normalizedRole = role?.toLowerCase() as Role;

  const activeRole: Role = ALL_ROLES.includes(normalizedRole)
    ? normalizedRole
    : "owner";

  return MENU_SECTIONS.filter((section) =>
    section.roles.includes(activeRole),
  ).filter((section) => section.items.length > 0);
};

// ============================================
// MAIN LAYOUT
// ============================================

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showPlanDetails, setShowPlanDetails] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  // ============================================
  // USER DATA
  // ============================================

  useEffect(() => {
    const userData = localStorage.getItem("user");

    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (error) {
        console.error("Failed to parse user data:", error);
      }
    }
  }, []);

  // ============================================
  // SIDEBAR CONTROLS
  // ============================================

  const toggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileSidebarOpen((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const closeMobileSidebar = () => {
    setMobileSidebarOpen(false);
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileSidebarOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ============================================
  // LOGOUT
  // ============================================

  const handleLogout = () => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    navigate("/");
  };

  // ============================================
  // RAZORPAY PAYMENT VERIFICATION
  // ============================================

  const verifyRazorpayPayment = async (response: any) => {
    try {
      const token = localStorage.getItem("authToken");

      if (!token) {
        navigate("/");
        return;
      }

      const result = await fetch(`${PAYMENT_BASE_URL}/razorpay/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_subscription_id: response.razorpay_subscription_id,
          razorpay_signature: response.razorpay_signature,
        }),
      });

      const verification = await result.json();

      if (!result.ok || !verification.success || !verification.data?.verified) {
        navigate("/billing?payment=failed", {
          state: {
            message:
              verification.message ||
              "Payment verification failed. Please contact support.",
          },
        });

        return;
      }

      if (verification.data.activated) {
        const userData = localStorage.getItem("user");

        if (userData) {
          try {
            const parsedUser = JSON.parse(userData);

            parsedUser.plan = verification.data.plan;

            localStorage.setItem("user", JSON.stringify(parsedUser));
            setUser(parsedUser);
          } catch (error) {
            console.error("Unable to update local user plan:", error);
          }
        }

        navigate("/billing?payment=success", {
          replace: true,
        });
      } else {
        navigate("/billing?payment=pending", {
          replace: true,
        });
      }
    } catch (error) {
      console.error("Razorpay verification error:", error);

      navigate("/billing?payment=pending", {
        replace: true,
        state: {
          message:
            "Your payment response was received, but verification is still pending.",
        },
      });
    }
  };

  // ============================================
  // RAZORPAY CHECKOUT
  // ============================================

  const openRazorpayCheckout = async (data: {
    subscriptionId: string;
    keyId: string;
  }) => {
    const loaded = await loadRazorpayScript();

    if (!loaded || !window.Razorpay) {
      throw new Error("Unable to load Razorpay Checkout. Please try again.");
    }

    const options = {
      key: data.keyId,
      subscription_id: data.subscriptionId,
      name: "WorkSphere",
      description: "WorkSphere Subscription",

      handler: async (response: any) => {
        await verifyRazorpayPayment(response);
      },

      modal: {
        ondismiss: () => {
          navigate("/billing?payment=cancelled", {
            replace: true,
          });
        },
      },

      theme: {
        color: "#2563EB",
      },
    };

    const razorpay = new window.Razorpay(options);

    razorpay.on("payment.failed", (response: any) => {
      console.error("Razorpay payment failed:", response);

      navigate("/billing?payment=failed", {
        replace: true,
        state: {
          message:
            response.error?.description ||
            "Your payment could not be completed.",
        },
      });
    });

    razorpay.open();
  };

  // ============================================
  // PLAN UPGRADE
  // ============================================

  const handleUpgrade = async (plan: "PRO" | "PREMIUM") => {
    if (upgrading) return;

    try {
      setUpgrading(true);

      const token = localStorage.getItem("authToken");

      if (!token) {
        alert("Your session has expired. Please login again.");
        navigate("/");
        return;
      }

      const response = await fetch(`${PAYMENT_BASE_URL}/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          provider: "razorpay",
          plan,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to create payment checkout.");
      }

      const subscriptionId = result.data?.subscriptionId;
      const keyId = result.data?.keyId;

      if (!subscriptionId || !keyId) {
        throw new Error(
          "Subscription ID or Razorpay Key ID was not returned by the server.",
        );
      }

      await openRazorpayCheckout({
        subscriptionId,
        keyId,
      });
    } catch (error: any) {
      console.error("Payment checkout error:", error);

      navigate("/billing?payment=failed", {
        state: {
          message: error.message || "Unable to initiate payment.",
        },
      });
    } finally {
      setUpgrading(false);
    }
  };

  // ============================================
  // ROLE-BASED NAVIGATION
  // ============================================

  const userRole = user?.role || "owner";

  const menuSections = getRoleMenus(userRole);

  const allMenuItems = menuSections.flatMap((section) => section.items);

  // Resolve current page, including nested routes.
  const activeMenuItem = allMenuItems.find(
    (item) =>
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`),
  );

  // ============================================
  // PLAN DETAILS
  // ============================================

  const currentPlan = user?.plan || "FREE";

  const planDetails = {
    FREE: {
      name: "Free Plan",
      icon: Sparkles,
      color: "text-gray-500",
      bgColor: "bg-gray-100",
      borderColor: "border-gray-200",
      features: ["Up to 10 members", "Basic features", "Email support"],
      nextPlan: "PRO",
      price: "₹0/month",
    },

    PRO: {
      name: "Pro Plan",
      icon: Star,
      color: "text-yellow-500",
      bgColor: "bg-yellow-50",
      borderColor: "border-yellow-200",
      features: [
        "Up to 50 members",
        "Advanced features",
        "Priority support",
        "10 departments",
      ],
      nextPlan: "PREMIUM",
      price: "₹1,999/month",
    },

    PREMIUM: {
      name: "Premium Plan",
      icon: Crown,
      color: "text-purple-500",
      bgColor: "bg-purple-50",
      borderColor: "border-purple-200",
      features: [
        "Unlimited members",
        "All features",
        "24/7 support",
        "Unlimited departments",
      ],
      nextPlan: null,
      price: "₹4,999/month",
    },
  };

  const currentPlanData =
    planDetails[currentPlan as keyof typeof planDetails] || planDetails.FREE;

  const PlanIcon = currentPlanData.icon;

  // ============================================
  // NAVIGATION ITEM COMPONENT
  // ============================================

  const NavItem = ({
    icon: Icon,
    label,
    active = false,
    className = "",
    onClick,
    collapsed = false,
  }: {
    icon: LucideIcon;
    label: string;
    active?: boolean;
    className?: string;
    onClick: () => void;
    collapsed?: boolean;
  }) => {
    return (
      <button
        type="button"
        title={collapsed ? label : undefined}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        onClick={onClick}
        className={`w-full flex items-center ${
          collapsed ? "justify-center px-2" : "gap-3 px-3"
        } py-2.5 rounded-lg text-left transition-all duration-200 ${
          active
            ? "bg-black/10 text-black font-semibold"
            : "text-gray-500 hover:bg-gray-100 hover:text-black"
        } ${className}`}
      >
        <Icon size={19} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />

        {!collapsed && (
          <span className="text-sm font-medium truncate">{label}</span>
        )}
      </button>
    );
  };

  // ============================================
  // SIDEBAR CONTENT
  // ============================================

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => {
    // Always show the expanded sidebar on mobile.
    const expanded = isMobile || sidebarOpen;

    return (
      <div className="flex flex-col h-full bg-white">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200 min-h-[65px]">
          <div className="flex items-center gap-2 text-xl font-bold min-w-0">
            <span className="bg-black text-white p-1.5 rounded-lg shrink-0">
              ◆
            </span>

            {expanded && (
              <span className="text-black truncate">WorkSphere</span>
            )}
          </div>

          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="hidden md:flex p-1 rounded-lg hover:bg-gray-100 transition-colors text-gray-500"
            >
              {sidebarOpen ? (
                <ChevronLeft size={20} />
              ) : (
                <ChevronRight size={20} />
              )}
            </button>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={closeMobileSidebar}
              aria-label="Close sidebar"
              className="flex md:hidden p-1 rounded-lg hover:bg-gray-100 transition-colors text-gray-500"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* User Profile */}
        <div
          className={`py-4 border-b border-gray-200 ${
            expanded ? "px-4" : "px-2"
          }`}
        >
          <div
            className={`flex items-center ${
              expanded ? "gap-3" : "justify-center"
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center text-white font-semibold text-sm shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>

            {expanded && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-black truncate">
                  {user?.name || "User"}
                </p>

                <p className="text-xs text-gray-500 truncate">
                  {user?.email || "user@email.com"}
                </p>

                <p className="text-xs text-gray-400 capitalize mt-0.5">
                  {userRole}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Plan Section */}
        {expanded && (
          <div className="px-3 py-3 border-b border-gray-200">
            <button
              type="button"
              onClick={() => setShowPlanDetails((prev) => !prev)}
              aria-expanded={showPlanDetails}
              className={`w-full flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all ${currentPlanData.bgColor} border ${currentPlanData.borderColor}`}
            >
              <div className="flex items-center gap-2 text-left">
                <PlanIcon className={`w-4 h-4 ${currentPlanData.color}`} />

                <div>
                  <p className="text-xs font-medium text-black">
                    {currentPlanData.name}
                  </p>

                  <p className="text-[10px] text-gray-500">
                    {currentPlanData.price}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {currentPlan !== "PREMIUM" && (
                  <span className="text-[10px] font-medium text-black bg-white px-2 py-0.5 rounded-full border border-gray-200">
                    Upgrade
                  </span>
                )}

                <ChevronRight
                  className={`w-4 h-4 text-gray-400 transition-transform ${
                    showPlanDetails ? "rotate-90" : ""
                  }`}
                />
              </div>
            </button>

            {/* Plan Details */}
            {showPlanDetails && (
              <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-black">
                    Plan Features:
                  </p>

                  {currentPlanData.features.map((feature) => (
                    <div
                      key={feature}
                      className="flex items-center gap-2 text-xs text-gray-600"
                    >
                      <span className="w-1 h-1 rounded-full bg-black shrink-0" />
                      {feature}
                    </div>
                  ))}

                  {currentPlan !== "PREMIUM" && (
                    <button
                      type="button"
                      disabled={upgrading}
                      className="w-full mt-2 bg-black text-white text-xs font-medium py-2 rounded-lg hover:bg-gray-800 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      onClick={() =>
                        handleUpgrade(
                          currentPlanData.nextPlan as "PRO" | "PREMIUM",
                        )
                      }
                    >
                      {upgrading
                        ? "Opening payment..."
                        : `Upgrade to ${currentPlanData.nextPlan}`}
                    </button>
                  )}

                  {currentPlan === "PREMIUM" && (
                    <div className="mt-1 text-xs text-purple-600 font-medium flex items-center gap-1">
                      <Crown className="w-3 h-3" />
                      You're on the best plan!
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-3 py-3 overflow-y-auto min-h-0">
          <div className="space-y-4">
            {menuSections.map((section, sectionIndex) => (
              <div key={`${section.title}-${sectionIndex}`}>
                {/* Section Heading */}
                {expanded && (
                  <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">
                    {section.title}
                  </p>
                )}

                {/* Section Items */}
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const active =
                      location.pathname === item.path ||
                      location.pathname.startsWith(`${item.path}/`);

                    return (
                      <NavItem
                        key={item.path}
                        icon={item.icon}
                        label={item.label}
                        active={active}
                        collapsed={!expanded}
                        onClick={() => {
                          navigate(item.path);
                          closeMobileSidebar();
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Navigation */}
          <div className="mt-5 pt-4 border-t border-gray-200 space-y-1">
            <NavItem
              icon={HelpCircle}
              label="Help & Support"
              collapsed={!expanded}
              onClick={() => {
                navigate("/help");
                closeMobileSidebar();
              }}
            />

            <NavItem
              icon={LogOut}
              label="Log Out"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              collapsed={!expanded}
              onClick={handleLogout}
            />
          </div>
        </nav>

        {/* Sidebar Footer */}
        <div
          className={`py-3 border-t border-gray-200 text-xs text-gray-400 ${
            expanded ? "px-4" : "px-2 text-center"
          }`}
        >
          {expanded ? "Version 2.0.0" : "v2.0"}
        </div>
      </div>
    );
  };

  // ============================================
  // MAIN RENDER
  // ============================================

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block fixed left-0 top-0 h-full bg-white border-r border-gray-200 transition-all duration-300 z-20 ${
          sidebarOpen ? "w-64" : "w-20"
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 z-40 md:hidden ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent isMobile />
      </aside>

      {/* Main Content */}
      <div
        className={`flex-1 min-w-0 transition-all duration-300 ${
          sidebarOpen ? "md:ml-64" : "md:ml-20"
        }`}
      >
        {/* Header */}
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm px-4 py-3 flex items-center justify-between border-b border-gray-200">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Open sidebar"
              className="p-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors md:hidden"
            >
              <Menu size={20} />
            </button>

            <h1 className="text-black text-lg font-semibold truncate">
              {activeMenuItem?.label || "WorkSphere"}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  currentPlan === "FREE"
                    ? "bg-gray-400"
                    : currentPlan === "PRO"
                      ? "bg-yellow-400"
                      : "bg-purple-400"
                }`}
              />

              <span className="text-xs text-gray-500 hidden sm:block">
                {currentPlan}
              </span>
            </div>

            <span className="text-sm text-gray-600 hidden sm:block max-w-32 truncate">
              {user?.name}
            </span>

            <div className="w-8 h-8 rounded-full bg-black flex items-center justify-center text-white font-semibold text-sm shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 md:p-6 flex flex-col flex-1 min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
