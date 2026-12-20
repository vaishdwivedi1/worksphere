import {
  BarChart3,
  Briefcase,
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
  Calendar,
  Megaphone,
  Gauge,
  UserCheck,
  Award,
  FolderGit,
  GitBranch,
  CheckSquare,
  ListTodo,
  FileText,
  Rocket,
  Layers,
} from "lucide-react";

import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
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
        {
          once: true,
        },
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

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [showPlanDetails, setShowPlanDetails] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  // Get user data from localStorage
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

  const toggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileSidebarOpen(!mobileSidebarOpen);
    } else {
      setSidebarOpen(!sidebarOpen);
    }
  };

  const closeMobileSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileSidebarOpen(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    navigate("/");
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

  // Verify Razorpay payment response on backend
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
        // Refresh locally stored user plan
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

  // Open Razorpay Standard Checkout popup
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

  // Create checkout for selected plan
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

  // Role-based sidebar menu items
  const getRoleMenus = (role: string) => {
    const roleMenus: Record<string, any[]> = {
      owner: [
        { icon: Users, label: "Members", path: STATICPATHS.members },
        { icon: UserCog, label: "Teams", path: STATICPATHS.teams },
        {
          icon: Megaphone,
          label: "Announcements",
          path: STATICPATHS.announcements,
        },
        { icon: Briefcase, label: "Jobs", path: STATICPATHS.jobs },
        { icon: Gauge, label: "Sales", path: STATICPATHS.sales },
        { icon: Megaphone, label: "Marketing", path: STATICPATHS.marketing },
        { icon: Settings, label: "Settings", path: STATICPATHS.settings },
        { icon: Calendar, label: "Leave", path: STATICPATHS.leave },
        { icon: Calendar, label: "Requests", path: STATICPATHS.requests },
        { icon: Calendar, label: "Todos", path: STATICPATHS.todo },
        { icon: Calendar, label: "Tickets", path: STATICPATHS.tickets },
        { icon: Calendar, label: "Sprints", path: STATICPATHS.sprints },
        { icon: Calendar, label: "Messaging", path: STATICPATHS.chat },
      ],

      admin: [
        { icon: Users, label: "Members", path: STATICPATHS.members },
        { icon: UserCog, label: "Teams", path: STATICPATHS.teams },
        { icon: Users, label: "HR", path: STATICPATHS.hr },
        { icon: Gauge, label: "Sales", path: STATICPATHS.sales },
        { icon: Megaphone, label: "Marketing", path: STATICPATHS.marketing },
      ],

      hr: [
        { icon: Users, label: "Employees", path: STATICPATHS.members },
        { icon: Calendar, label: "Leave", path: STATICPATHS.leave },
        {
          icon: Megaphone,
          label: "Announcements",
          path: STATICPATHS.announcements,
        },
        { icon: Briefcase, label: "Jobs", path: STATICPATHS.jobs },
      ],

      developer: [
        { icon: FolderGit, label: "Projects", path: STATICPATHS.projects },
        { icon: GitBranch, label: "Sprints", path: STATICPATHS.sprints },
        { icon: ListTodo, label: "Tasks", path: STATICPATHS.tasks },
        { icon: CheckSquare, label: "TODO", path: STATICPATHS.todo },
        { icon: FileText, label: "Documents", path: STATICPATHS.documents },
        { icon: Rocket, label: "Releases", path: STATICPATHS.releases },
      ],

      sales: [
        { icon: Gauge, label: "Leads", path: STATICPATHS.leads },
        {
          icon: UserCheck,
          label: "Assign/Reassign",
          path: STATICPATHS.assignReassign,
        },
        {
          icon: BarChart3,
          label: "Sales Analytics",
          path: STATICPATHS.salesAnalytics,
        },
        { icon: Award, label: "Performance", path: STATICPATHS.performance },
      ],

      marketing: [
        { icon: Megaphone, label: "Campaigns", path: STATICPATHS.campaigns },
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
    };

    return roleMenus[role] || roleMenus.owner;
  };

  const userRole = user?.role || "owner";
  const menuItems = getRoleMenus(userRole);

  // Plan details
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

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-gray-200">
        <div className="flex items-center gap-2 text-xl font-bold">
          <span className="bg-black text-white p-1.5 rounded-lg transition-colors">
            ◆
          </span>

          {sidebarOpen ? <span className="text-black">WorkSphere</span> : null}
        </div>

        <button
          onClick={toggleSidebar}
          className="hidden md:flex p-1 rounded-lg hover:bg-gray-100 transition-colors text-gray-500"
        >
          {sidebarOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
        </button>

        <button
          onClick={toggleSidebar}
          className="flex md:hidden p-1 rounded-lg hover:bg-gray-100 transition-colors text-gray-500"
        >
          <X size={20} />
        </button>
      </div>

      {/* User Profile Section */}
      <div className="px-4 py-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center text-white font-semibold text-sm">
            {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
          </div>

          {sidebarOpen ? (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-black truncate">
                {user?.name || "User"}
              </p>

              <p className="text-xs text-gray-500 truncate">
                {user?.email || "user@email.com"}
              </p>

              <p className="text-xs text-gray-400 capitalize">
                Role: {userRole}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Plan Section */}
      {sidebarOpen && (
        <div className="px-3 py-3 border-b border-gray-200">
          <div
            className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all ${currentPlanData.bgColor} border ${currentPlanData.borderColor}`}
            onClick={() => setShowPlanDetails(!showPlanDetails)}
          >
            <div className="flex items-center gap-2">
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
          </div>

          {/* Plan Details Dropdown */}
          {showPlanDetails && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
              <div className="space-y-2">
                <p className="text-xs font-medium text-black">Plan Features:</p>

                {currentPlanData.features.map((feature, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 text-xs text-gray-600"
                  >
                    <span className="w-1 h-1 rounded-full bg-black" />
                    {feature}
                  </div>
                ))}

                {currentPlan !== "PREMIUM" && (
                  <button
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

      {/* Navigation Items */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        <div className="space-y-1">
          {menuItems.map((item) => (
            <NavItem
              key={item.path}
              icon={item.icon}
              label={item.label}
              active={location.pathname === item.path}
              onClick={() => {
                navigate(item.path);
                closeMobileSidebar();
              }}
              sidebarOpen={sidebarOpen}
            />
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200">
          <NavItem
            icon={HelpCircle}
            label="Help & Support"
            sidebarOpen={sidebarOpen}
            onClick={() => {
              navigate("/help");
              closeMobileSidebar();
            }}
          />

          <NavItem
            icon={LogOut}
            label="Log Out"
            className="text-red-600 hover:bg-red-50"
            sidebarOpen={sidebarOpen}
            onClick={handleLogout}
          />
        </div>
      </nav>

      {/* Sidebar Footer */}
      <div className="px-4 py-3 border-t border-gray-200 text-xs text-gray-400">
        <p>Version 2.0.0</p>
      </div>
    </div>
  );

  const NavItem = ({
    icon: Icon,
    label,
    active = false,
    className = "",
    onClick = () => {},
    sidebarOpen = true,
  }: {
    icon: any;
    label: string;
    active?: boolean;
    className?: string;
    onClick?: () => void;
    sidebarOpen?: boolean;
  }) => {
    if (!sidebarOpen && window.innerWidth >= 768) {
      return (
        <div className="flex justify-center py-3">
          <div
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              active
                ? "bg-black/10 text-black"
                : "text-gray-500 hover:bg-gray-100 hover:text-black"
            } ${className}`}
            title={label}
            onClick={onClick}
          >
            <Icon size={20} />
          </div>
        </div>
      );
    }

    return (
      <div
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
          active
            ? "bg-black/10 text-black"
            : "text-gray-500 hover:bg-gray-100 hover:text-black"
        } ${className}`}
        onClick={onClick}
      >
        <Icon size={20} />
        <span className="text-sm font-medium">{label}</span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Desktop Sidebar */}
      <div
        className={`hidden md:block fixed left-0 top-0 h-full bg-white border-r border-gray-200 transition-all duration-300 z-20 ${
          sidebarOpen ? "w-64" : "w-20"
        }`}
      >
        <SidebarContent />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={closeMobileSidebar}
        />
      )}

      {/* Mobile Sidebar */}
      <div
        className={`fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 z-40 md:hidden ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent />
      </div>

      {/* Main Content */}
      <div
        className={`flex-1 transition-all duration-300 ${
          sidebarOpen && window.innerWidth >= 768
            ? "ml-64"
            : window.innerWidth >= 768
              ? "ml-16"
              : "ml-0"
        }`}
      >
        {/* Header */}
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm px-4 py-3 flex items-center justify-between border-b border-gray-200">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors md:hidden"
            >
              <Menu size={20} />
            </button>

            <h1 className="text-black text-lg font-semibold">
              {menuItems.find((item) => item.path === location.pathname)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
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

            <span className="text-sm text-gray-600 hidden sm:block">
              {user?.name}
            </span>

            <div className="w-8 h-8 rounded-full bg-black flex items-center justify-center text-white font-semibold text-sm">
              {user?.name?.charAt(0)?.toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 md:p-6 flex flex-col flex-1">{children}</main>
      </div>
    </div>
  );
};

export default MainLayout;
