import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TiPlus } from "react-icons/ti";
import EditLenderModal from "./EditLenderModal";
import TransferLenderPortalModal from "./TransferLenderPortalModal";
import { useNavigate } from "react-router-dom";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import PageMeta from "../../components/common/PageMeta";

import {
  RefreshCcw,
  Search,
  Building2,
  SearchX,
  ChevronLeft,
  ChevronRight,
  Mail,
  Users,
  UserCheck,
  Activity,
  PackagePlus,
  Phone,
  Upload,
  Link2,
  ArrowRightLeft,
  X,
  Trash2,
  RotateCcw,
  MoreVertical,
  Pencil,
} from "lucide-react";
import Swal from "sweetalert2";
Swal.mixin({
  customClass: {
    popup: "swal-high-z",
  },
});
import { Eye, EyeOff } from "lucide-react";
import LenderProductAssign from "../LoanProducts/LenderAssignProduct";
import toast from "react-hot-toast";
import LenderInvitesPanel from "./LenderInvitesPanel";
import BulkInviteLendersModal from "./BulkInviteLendersModal";

type Lender = {
  id: any;
  name: string;
  email: string;
  phone: string;
  status?: string;
  createdAt?: string;
  deletedAt?: string | null;
  isDeleted?: boolean;
  purgeAt?: string | null;
  daysUntilPurge?: number | null;
  retentionDays?: number | null;
  brokerName?: string;
  profileImage?: string | null;
  profileStatus?: string | null;

  brokerOrgId?: string;

  adminFirstName?: string;
  adminLastName?: string;
  adminEmail?: string;
  adminPhone?: string;
};

type Admin = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
};

// 🔹 Broker type for optional assignment
type BrokerOrg = {
  id: string;
  name: string;
  email?: string;
};

// const STATUS_ORDER = ["ACTIVE", "INACTIVE"]; // keep real backend enum

function statusClass(status?: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/40";
    case "INACTIVE":
      return "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-500/10 dark:text-yellow-300 dark:border-yellow-500/40";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200 dark:bg-slate-600/30 dark:text-slate-100 dark:border-slate-500";
  }
}

function profileStatusMeta(status?: string | null) {
  switch (status) {
    case "COMPLETED":
      return {
        label: "Complete",
        className:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300",
      };
    case "INCOMPLETE":
      return {
        label: "Incomplete",
        className:
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300",
      };
    default:
      return {
        label: "Draft",
        className:
          "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-200",
      };
  }
}

function formatLenderContactName(lender: {
  adminFirstName?: string | null;
  adminLastName?: string | null;
}) {
  return [lender.adminFirstName, lender.adminLastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
}

export default function LenderAllLendersPage() {
  const [lenders, setLenders] = useState<Lender[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowLoadingId, setRowLoadingId] = useState<any | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [inviteLoading, setInviteLoading] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [form, setForm] = useState({
    organizationName: "",
    organizationEmail: "",
    organizationPhone: "",
    adminFirstName: "",
    adminLastName: "",
    adminEmail: "",
    adminPassword: "",
    // optional broker assignment
    brokerOrgId: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingLender, setEditingLender] = useState<Lender | null>(null);
  const [transferringLender, setTransferringLender] = useState<Lender | null>(
    null,
  );

  const [query, setQuery] = useState("");
  const debouncedSearch = useDebouncedValue(query.trim(), 350);
  const [pageSize, setPageSize] = useState<number>(8);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Admins modal & editing state
  const [showAdminsFor, setShowAdminsFor] = useState<Lender | null>(null);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [adminsError, setAdminsError] = useState<string | null>(null);

  // Admin inline-edit state
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [adminEditForm, setAdminEditForm] = useState<Admin>({});
  const [adminSaving, setAdminSaving] = useState(false);

  //  brokers for dropdown
  const [brokers, setBrokers] = useState<BrokerOrg[]>([]);
  const [loadingBrokers, setLoadingBrokers] = useState(false);
  const [brokersError, setBrokersError] = useState<string | null>(null);

  const [showAssignPopup, setShowAssignPopup] = useState(false);
  const [newCreatedLenderId, setNewCreatedLenderId] = useState<string | null>(
    null,
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isBulkInviteOpen, setIsBulkInviteOpen] = useState(false);
  const [inviteListKey, setInviteListKey] = useState(0);
  const [listView, setListView] = useState<"lenders" | "archived" | "invites">(
    "lenders",
  );
  const [profileFilter, setProfileFilter] = useState<
    "ALL" | "DRAFT" | "INCOMPLETE" | "COMPLETED"
  >("ALL");
  const [tabCounts, setTabCounts] = useState({
    lenders: 0,
    deleted: 0,
    invites: 0,
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const MENU_WIDTH = 208;

  const publicPartnerLink = (() => {
    const lenderBase = String(
      import.meta.env.VITE_LENDER_URI || "http://localhost:5174",
    ).replace(/\/$/, "");
    return `${lenderBase}/partner`;
  })();

  const copyPublicPartnerLink = async () => {
    try {
      await navigator.clipboard.writeText(publicPartnerLink);
      toast.success("Lender signup link copied to clipboard.");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const [inviteForm, setInviteForm] = useState({
    companyName: "",
    fullName: "",
    email: "",
    phone: "",
  });

  const [inviteErrors, setInviteErrors] = useState({
    companyName: "",
    name: "",
    email: "",
    phone: "",
  });

  const [inviteApiError, setInviteApiError] = useState("");

  const navigate = useNavigate();

  const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000"; // adjust if needed

  const usPhoneRegex = /^\d{3}-\d{3}-\d{4}$/;

  const fetchTabCounts = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const headers = getAuthHeaders();
        const [activeRes, deletedRes, invitesRes] = await Promise.all([
          fetch(`${API_BASE}/admin/lenders/read?page=1&limit=1`, {
            method: "GET",
            headers,
            signal,
          }),
          fetch(
            `${API_BASE}/admin/lenders/read?page=1&limit=1&archived=true`,
            {
              method: "GET",
              headers,
              signal,
            },
          ),
          fetch(`${API_BASE}/admin/invite-lenders?page=1&limit=1`, {
            method: "GET",
            headers,
            signal,
          }),
        ]);

        const [activeJson, deletedJson, invitesJson] = await Promise.all([
          activeRes.ok ? activeRes.json() : Promise.resolve({}),
          deletedRes.ok ? deletedRes.json() : Promise.resolve({}),
          invitesRes.ok ? invitesRes.json() : Promise.resolve({}),
        ]);

        setTabCounts({
          lenders: Number(activeJson?.data?.total ?? 0),
          deleted: Number(deletedJson?.data?.total ?? 0),
          invites: Number(
            invitesJson?.meta?.all ?? invitesJson?.meta?.total ?? 0,
          ),
        });
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error("Fetch tab counts failed:", err);
      }
    },
    [API_BASE],
  );

  useEffect(() => {
    fetchBrokers();
    const controller = new AbortController();
    fetchTabCounts(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, pageSize, profileFilter]);

  useEffect(() => {
    setSelectedIds([]);
    setOpenMenuId(null);
  }, [listView, currentPage, debouncedSearch, pageSize, profileFilter]);

  useEffect(() => {
    if (!openMenuId) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest?.("[data-lender-menu-trigger]")) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setOpenMenuId(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };

    const onRepositionClose = () => setOpenMenuId(null);

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onRepositionClose);
    window.addEventListener("scroll", onRepositionClose, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onRepositionClose);
      window.removeEventListener("scroll", onRepositionClose, true);
    };
  }, [openMenuId]);

  const openRowMenu = (lenderId: string, anchor: HTMLElement) => {
    const rect = anchor.getBoundingClientRect();
    const estimatedHeight = listView === "archived" ? 96 : 188;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight + 8;
    const top = openUp
      ? Math.max(8, rect.top - estimatedHeight - 4)
      : rect.bottom + 4;
    const left = Math.min(
      Math.max(8, rect.right - MENU_WIDTH),
      window.innerWidth - MENU_WIDTH - 8,
    );
    setMenuPos({ top, left });
    setOpenMenuId((prev) => (prev === lenderId ? null : lenderId));
  };

  function getAuthHeaders(): Record<string, string> {
    try {
      const token = sessionStorage.getItem("admin_token");
      if (token) {
        return {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };
      }
    } catch {
      // ignore
    }
    return { "Content-Type": "application/json" };
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const usPhoneRegex = /^(?:\+1\s?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}$/;

    const nameRegex = /^[A-Za-z\s'-]+$/;

    const strongPassword =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;

    if (!form.organizationName.trim()) {
      newErrors.organizationName = "Organization name is required.";
    } else if (form.organizationName.trim().length < 2) {
      newErrors.organizationName = "Minimum 2 characters required.";
    }

    if (!emailRegex.test(form.organizationEmail)) {
      newErrors.organizationEmail = "Enter a valid email address.";
    }

    if (!usPhoneRegex.test(form.organizationPhone)) {
      newErrors.organizationPhone =
        "Enter valid US phone number (e.g., 123-456-7890).";
    }

    if (!form.adminFirstName.trim()) {
      newErrors.adminFirstName = "First name is required.";
    } else if (!nameRegex.test(form.adminFirstName)) {
      newErrors.adminFirstName = "Only letters allowed.";
    }

    if (!form.adminLastName.trim()) {
      newErrors.adminLastName = "Last name is required.";
    } else if (!nameRegex.test(form.adminLastName)) {
      newErrors.adminLastName = "Only letters allowed.";
    }

    if (!emailRegex.test(form.adminEmail)) {
      newErrors.adminEmail = "Enter a valid email address.";
    }

    if (!strongPassword.test(form.adminPassword)) {
      newErrors.adminPassword =
        "Password must be 8+ chars, include uppercase, lowercase, number & special character.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const validateInvite = () => {
    const errors = {
      companyName: "",
      name: "",
      email: "",
      phone: "",
    };

    let isValid = true;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!inviteForm.companyName.trim()) {
      errors.companyName = "Company name is required";
      isValid = false;
    }

    if (!inviteForm.fullName.trim()) {
      errors.name = "Name is required";
      isValid = false;
    }

    if (!inviteForm.email.trim()) {
      errors.email = "Email is required";
      isValid = false;
    } else if (!emailRegex.test(inviteForm.email)) {
      errors.email = "Enter valid email address";
      isValid = false;
    }

    if (!inviteForm.phone.trim()) {
      errors.phone = "Phone number is required";
      isValid = false;
    } else if (!usPhoneRegex.test(inviteForm.phone)) {
      errors.phone = "Enter valid US phone number (e.g. 222-222-2222)";
      isValid = false;
    }

    setInviteErrors(errors);

    return isValid;
  };

  const formatUSPhone = (value: string) => {
    const numbers = value.replace(/\D/g, "");

    if (numbers.length <= 3) return numbers;

    if (numbers.length <= 6) {
      return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
    }

    return `${numbers.slice(0, 3)}-${numbers.slice(3, 6)}-${numbers.slice(0, 10).slice(6)}`;
  };

  // -------- LENDERS LIST --------
  const fetchLenders = useCallback(
    async (signal?: AbortSignal, pageOverride?: number) => {
      setLoading(true);

      try {
        const page = pageOverride ?? currentPage;
        const headers = getAuthHeaders();
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
        });
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (listView === "archived") params.set("archived", "true");
        if (profileFilter !== "ALL") params.set("profileStatus", profileFilter);

        const res = await fetch(
          `${API_BASE}/admin/lenders/read?${params.toString()}`,
          {
            method: "GET",
            headers,
            signal,
          },
        );

        if (!res.ok) throw new Error(`Failed to fetch lenders: ${res.status}`);

        const json = await res.json();
        const list = json?.data?.results || [];

        const normalized: Lender[] = list.map((o: any) => ({
          id: o.id,
          name: o.organizationName,
          email: o.organizationEmail,
          phone: o.organizationPhone,
          status: o.organizationStatus,
          isDeleted: o.isDeleted === true,
          deletedAt: o.deletedAt || null,
          purgeAt: o.purgeAt || null,
          daysUntilPurge:
            typeof o.daysUntilPurge === "number" ? o.daysUntilPurge : null,
          retentionDays:
            typeof o.retentionDays === "number" ? o.retentionDays : null,
          adminFirstName: o.adminFirstName,
          adminLastName: o.adminLastName,
          adminEmail: o.adminEmail,
          adminPhone: o.adminPhone,
          brokerOrgId: o.brokerOrgId,
          brokerName: o.brokerName,
          createdAt: o.createdAt,
          profileImage: null,
          profileStatus: o.profileStatus || "DRAFT",
        }));

        setLenders(normalized);
        setTotal(Number(json?.data?.total ?? normalized.length));
        setTotalPages(
          Math.max(1, Number(json?.data?.totalPages) || 1),
        );
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error("Fetch lenders failed:", err);
      } finally {
        setLoading(false);
      }
    },
    [API_BASE, currentPage, debouncedSearch, listView, pageSize, profileFilter],
  );

  /** After delete/restore: clamp page if emptied, then refetch list + tab counts. */
  const refreshLendersAfterMutation = useCallback(
    async (removedCount: number) => {
      const nextTotal = Math.max(0, total - Math.max(0, removedCount));
      const nextPages = Math.max(
        1,
        Math.ceil(nextTotal / Math.max(pageSize, 1)) || 1,
      );
      const nextPage = Math.min(currentPage, nextPages);

      setSelectedIds([]);
      if (nextPage !== currentPage) {
        setCurrentPage(nextPage);
      }

      await Promise.all([
        fetchLenders(undefined, nextPage),
        fetchTabCounts(),
      ]);
    },
    [currentPage, fetchLenders, fetchTabCounts, pageSize, total],
  );

  useEffect(() => {
    if (listView === "invites") return;
    const controller = new AbortController();
    fetchLenders(controller.signal);
    return () => controller.abort();
  }, [fetchLenders, listView]);

  // -------- BROKERS (for dropdown) --------
  async function fetchBrokers() {
    setLoadingBrokers(true);
    setBrokersError(null);
    try {
      const headers = getAuthHeaders();
      const res = await fetch(`${API_BASE}/admin/brokers/read/`, {
        method: "GET",
        headers,
      });

      if (!res.ok) throw new Error(`Failed to fetch brokers: ${res.status}`);

      const json = await res.json();
      const list = Array.isArray(json)
        ? json
        : json.data?.results || json.data || [];

      const normalized: BrokerOrg[] = (list as any[]).map(
        (b: any, idx: number) => ({
          id: b.id ?? String(idx + 1),
          name: b.name ?? b.organizationName ?? "Unnamed Broker",
          email: b.email ?? b.organizationEmail ?? "",
        }),
      );

      setBrokers(normalized);
    } catch (err: any) {
      console.error("fetchBrokers error:", err);
      setBrokersError(err?.message || "Failed to load brokers");
    } finally {
      setLoadingBrokers(false);
    }
  }

  const openAdd = () => {
    navigate("/add-lender");
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const pageIds = useMemo(
    () => lenders.map((l) => String(l.id)),
    [lenders],
  );

  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const somePageSelected =
    pageIds.some((id) => selectedIds.includes(id)) && !allPageSelected;

  const toggleSelectAllPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
      return;
    }
    setSelectedIds((prev) => [...new Set([...prev, ...pageIds])]);
  };

  const handleDelete = async (lender: Lender) => {
    const safeName = String(lender.name || "this lender")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

    const result = await Swal.fire({
      title: "Delete this lender?",
      icon: "warning",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 12px">
            Remove <strong style="color:#0f172a">${safeName}</strong> from the active list?
          </p>
          <ul style="margin:0 0 14px;padding-left:18px;color:#475569">
            <li>Login &amp; broker access turn off</li>
            <li>Data stays in <strong>Deleted</strong> for 30 days (restorable)</li>
            <li>After 30 days it is permanently removed</li>
          </ul>
          <p style="margin:0;font-size:13px;color:#64748b">
            Type <strong style="color:#dc2626;letter-spacing:0.04em">DELETE</strong> to confirm.
          </p>
        </div>
      `,
      input: "text",
      inputPlaceholder: "Type DELETE",
      inputAttributes: {
        autocapitalize: "off",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": "Type DELETE to confirm",
      },
      showCancelButton: true,
      focusCancel: true,
      reverseButtons: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      customClass: {
        popup: "swal-high-z",
        input: "swal2-input",
      },
      inputValidator: (value) => {
        if ((value || "").trim() !== "DELETE") {
          return "Type DELETE in all caps to confirm";
        }
        return null;
      },
    });

    if (!result.isConfirmed) return;

    setRowLoadingId(lender.id);

    try {
      const token = sessionStorage.getItem("admin_token");

      const res = await fetch(
        `${API_BASE}/admin/lenders/delete/${lender.id}`,
        {
          method: "DELETE",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Delete failed");
      }

      await refreshLendersAfterMutation(1);

      Swal.fire({
        icon: "success",
        title: "Deleted",
        text: "Lender moved to Deleted. Restore within 30 days, or it will be permanently removed.",
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Could not delete",
        text: err?.message || "Could not delete lender. Try again.",
      });
    } finally {
      setRowLoadingId(null);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || bulkLoading) return;

    const count = selectedIds.length;
    const result = await Swal.fire({
      title: `Delete ${count} lender${count === 1 ? "" : "s"}?`,
      icon: "warning",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 12px">
            Remove <strong style="color:#0f172a">${count}</strong> selected lender${
              count === 1 ? "" : "s"
            } from the active list?
          </p>
          <ul style="margin:0 0 14px;padding-left:18px;color:#475569">
            <li>Login &amp; broker access turn off</li>
            <li>Data stays in <strong>Deleted</strong> for 30 days (restorable)</li>
            <li>After 30 days it is permanently removed</li>
          </ul>
          <p style="margin:0;font-size:13px;color:#64748b">
            Type <strong style="color:#dc2626;letter-spacing:0.04em">DELETE</strong> to confirm.
          </p>
        </div>
      `,
      input: "text",
      inputPlaceholder: "Type DELETE",
      inputAttributes: {
        autocapitalize: "off",
        autocomplete: "off",
        spellcheck: "false",
        "aria-label": "Type DELETE to confirm",
      },
      showCancelButton: true,
      focusCancel: true,
      reverseButtons: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: `Delete ${count}`,
      cancelButtonText: "Cancel",
      customClass: {
        popup: "swal-high-z",
        input: "swal2-input",
      },
      inputValidator: (value) => {
        if ((value || "").trim() !== "DELETE") {
          return "Type DELETE in all caps to confirm";
        }
        return null;
      },
    });

    if (!result.isConfirmed) return;

    setBulkLoading(true);
    try {
      const token = sessionStorage.getItem("admin_token");
      const res = await fetch(`${API_BASE}/admin/lenders/delete/bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ids: selectedIds }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Bulk delete failed");
      }

      const deletedCount = Array.isArray(json?.data?.deleted)
        ? json.data.deleted.length
        : selectedIds.length;
      const failedCount = Number(json?.data?.failed?.length || 0);

      await refreshLendersAfterMutation(deletedCount);

      Swal.fire({
        icon: failedCount ? "warning" : "success",
        title: failedCount ? "Partially deleted" : "Deleted",
        text: failedCount
          ? `${deletedCount} deleted, ${failedCount} failed. Restore within 30 days from Deleted.`
          : `${deletedCount} lender${deletedCount === 1 ? "" : "s"} moved to Deleted.`,
        timer: 2400,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Could not delete",
        text: err?.message || "Could not delete lenders. Try again.",
      });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleRestore = async (lender: Lender) => {
    const safeName = String(lender.name || "this lender")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

    const result = await Swal.fire({
      title: "Restore lender?",
      icon: "question",
      iconColor: "#4C78F5",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 12px">
            Bring <strong style="color:#0f172a">${safeName}</strong> back to All Lenders?
          </p>
          <ul style="margin:0;padding-left:18px;color:#475569">
            <li>Login access &amp; products turn back on</li>
            <li>Broker links stay disconnected until reassigned</li>
          </ul>
        </div>
      `,
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonColor: "#4C78F5",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: "Restore lender",
      cancelButtonText: "Keep deleted",
      customClass: { popup: "swal-high-z" },
    });

    if (!result.isConfirmed) return;

    setRowLoadingId(lender.id);

    try {
      const token = sessionStorage.getItem("admin_token");

      const res = await fetch(
        `${API_BASE}/admin/lenders/restore/${lender.id}`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Restore failed");
      }

      await refreshLendersAfterMutation(1);

      Swal.fire({
        icon: "success",
        title: "Restored",
        text:
          json?.message ||
          "Lender restored to the active list.",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Could not restore",
        text: err?.message || "Could not restore lender. Try again.",
      });
    } finally {
      setRowLoadingId(null);
    }
  };

  const handleBulkRestore = async () => {
    if (selectedIds.length === 0 || bulkLoading) return;

    const count = selectedIds.length;
    const result = await Swal.fire({
      title: `Restore ${count} lender${count === 1 ? "" : "s"}?`,
      icon: "question",
      iconColor: "#4C78F5",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 12px">
            Bring <strong style="color:#0f172a">${count}</strong> selected lender${
              count === 1 ? "" : "s"
            } back to All Lenders?
          </p>
          <ul style="margin:0;padding-left:18px;color:#475569">
            <li>Login access &amp; products turn back on</li>
            <li>Broker links stay disconnected until reassigned</li>
          </ul>
        </div>
      `,
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonColor: "#4C78F5",
      cancelButtonColor: "#94a3b8",
      confirmButtonText: `Restore ${count}`,
      cancelButtonText: "Keep deleted",
      customClass: { popup: "swal-high-z" },
    });

    if (!result.isConfirmed) return;

    setBulkLoading(true);
    try {
      const token = sessionStorage.getItem("admin_token");
      const res = await fetch(`${API_BASE}/admin/lenders/restore/bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ids: selectedIds }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Bulk restore failed");
      }

      const restoredCount = Array.isArray(json?.data?.restored)
        ? json.data.restored.length
        : selectedIds.length;
      const failedCount = Number(json?.data?.failed?.length || 0);

      await refreshLendersAfterMutation(restoredCount);

      Swal.fire({
        icon: failedCount ? "warning" : "success",
        title: failedCount ? "Partially restored" : "Restored",
        text: failedCount
          ? `${restoredCount} restored, ${failedCount} failed.`
          : `${restoredCount} lender${restoredCount === 1 ? "" : "s"} restored.`,
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Could not restore",
        text: err?.message || "Could not restore lenders. Try again.",
      });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFormError(null);

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload: any = {
        organizationName: form.organizationName.trim(),
        organizationEmail: form.organizationEmail.trim(),
        organizationPhone: form.organizationPhone.trim(),
        adminFirstName: form.adminFirstName.trim(),
        adminLastName: form.adminLastName.trim(),
        adminEmail: form.adminEmail.trim(),
        adminPassword: form.adminPassword,
      };

      if (form.brokerOrgId) {
        payload.brokerOrgId = form.brokerOrgId;
      }

      const headers = getAuthHeaders();

      const res = await fetch(`${API_BASE}/admin/lenders/create`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json?.message || `Server returned ${res.status}`);
        return;
      }

      const createdId = json?.data?.organizationId ?? json?.data?.id ?? null;

      if (!createdId) {
        setFormError("Lender created but ID not returned from server.");
        return;
      }

      // close create modal
      setIsAddOpen(false);

      // store new lender id
      setNewCreatedLenderId(createdId);

      // open assign popup
      setShowAssignPopup(true);
    } catch (err: any) {
      console.error(err);
      setFormError(err.message || "Network error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleInvite = async () => {
    if (!validateInvite()) return;

    setInviteApiError("");
    setInviteLoading(true);

    try {
      const token = sessionStorage.getItem("admin_token");

      const res = await fetch(`${API_BASE}/admin/invite-lenders/invite`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          companyName: inviteForm.companyName.trim(),
          fullName: inviteForm.fullName.trim(),
          email: inviteForm.email.trim().toLowerCase(),
          phone: inviteForm.phone.replace(/\D/g, ""),
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setInviteApiError(json?.message || "Failed to send invite.");
        return;
      }

      toast.success("Invitation sent successfully");

      setInviteForm({
        companyName: "",
        fullName: "",
        email: "",
        phone: "",
      });

      setIsInviteOpen(false);
      setListView("invites");
      setInviteListKey((k) => k + 1);
      setTabCounts((prev) => ({ ...prev, invites: prev.invites + 1 }));
    } catch (err: any) {
      setInviteApiError("Something went wrong. Please try again.");
    } finally {
      setInviteLoading(false);
    }
  };

  const formatTabCount = (n: number) => (n > 999 ? "999+" : String(n));

  const totalLenders = total;
  const showingFrom = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const showingTo = Math.min(currentPage * pageSize, total);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  function gotoPage(page: number) {
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function getPageNumbers() {
    const pages: (number | "ellipsis")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push("ellipsis");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (currentPage < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  }

  // const openEditModal = async (b: Lender) => {
  //   try {
  //     const token = sessionStorage.getItem("admin_token");

  //     const res = await fetch(`${API_BASE}/admin/lenders/read?search=${b.id}`, {
  //       headers: {
  //         "Content-Type": "application/json",
  //         ...(token ? { Authorization: `Bearer ${token}` } : {}),
  //       },
  //     });

  //     if (!res.ok) throw new Error("Failed to fetch lender");

  //     const json = await res.json();

  //     const lender = json?.data?.results?.[0];

  //     if (!lender) {
  //       toast.error("Lender not found");
  //       return;
  //     }

  //     setEditingLender({
  //       id: lender.id,

  //       name: lender.organizationName,
  //       email: lender.organizationEmail,
  //       phone: lender.organizationPhone,

  //       brokerOrgId: lender.brokerOrgId || "",

  //       adminFirstName: lender.adminFirstName || "",
  //       adminLastName: lender.adminLastName || "",
  //       adminEmail: lender.adminEmail || "",
  //     });
  //   } catch (err) {
  //     console.error("Failed to load lender details", err);
  //     toast.error("Failed to load lender details");
  //   }
  // };

  const handleEditSave = async (payload: {
    id: string;
    name: string;
    email: string;
    phone: string;
    brokerOrgId: string | null;
    adminFirstName?: string;
    adminLastName?: string;
    adminEmail?: string;
  }) => {
    try {
      const token = sessionStorage.getItem("admin_token");

      const res = await fetch(
        `${API_BASE}/admin/lenders/update/${payload.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            organizationName: payload.name,
            organizationEmail: payload.email,
            organizationPhone: payload.phone,

            adminFirstName: payload.adminFirstName,
            adminLastName: payload.adminLastName,
            adminEmail: payload.adminEmail,

            brokerOrgId: payload.brokerOrgId,
          }),
        },
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Update failed");
      }

      toast.success("Lender updated successfully");

      setEditingLender(null);

      await fetchLenders();
    } catch (err) {
      console.error("Failed to update lender:", err);
      toast.error("Failed to update lender");
    }
  };

  const changeStatusFor = async (lender: Lender) => {
    if (!lender?.id) return;

    const current = (lender.status || "UNKNOWN").toUpperCase();
    const next = current === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    const result = await Swal.fire({
      title: "Change Status?",
      text: `Do you want to mark this lender as ${next}?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, change it",
    });

    if (!result.isConfirmed) return;

    const prevStatus = lender.status;

    setLenders((prev) =>
      prev.map((b) => (b.id === lender.id ? { ...b, status: next } : b)),
    );

    setRowLoadingId(lender.id);

    try {
      const token = sessionStorage.getItem("admin_token");

      const path =
        next === "ACTIVE"
          ? `${API_BASE}/admin/lenders/status/activate/${lender.id}`
          : `${API_BASE}/admin/lenders/status/deactivate/${lender.id}`;

      const res = await fetch(path, {
        method: "PATCH",
        headers: {
          // "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) throw new Error("Status update failed");

      Swal.fire({
        icon: "success",
        title: "Updated!",
        text: `Lender is now ${next}`,
        timer: 1300,
        showConfirmButton: false,
      });
    } catch (err: any) {
      setLenders((prev) =>
        prev.map((b) =>
          b.id === lender.id ? { ...b, status: prevStatus } : b,
        ),
      );

      Swal.fire({
        icon: "error",
        title: "Error",
        text: err?.message || "Failed to update status. Try again.",
      });
    } finally {
      setRowLoadingId(null);
    }
  };

  // ------------------------------
  // Fetch admins for a lender id
  // ------------------------------
  async function fetchAdmins(lenderId: any) {
    setLoadingAdmins(true);
    setAdmins([]);
    setAdminsError(null);

    try {
      const token = sessionStorage.getItem("admin_token");
      const res = await fetch(`${API_BASE}/admin/lenders/read/${lenderId}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok)
        throw new Error(`Failed to load lender admins: ${res.status}`);

      const json = await res.json().catch(() => ({}));
      const org = json?.data?.organization;
      const adminUser = json?.data?.adminUser;

      let adminList: any[] = [];

      if (Array.isArray(org?.users) && org.users.length > 0) {
        adminList = org.users;
      } else if (adminUser) {
        adminList = [adminUser];
      }

      const normalized: Admin[] = adminList.map((a: any) => ({
        id: a.id,
        firstName: a.firstName ?? "",
        lastName: a.lastName ?? "",
        email: a.email ?? "",
        phone: a.phone ?? "",
      }));

      setAdmins(normalized);
    } catch (err: any) {
      console.error("fetchAdmins error:", err);
      setAdminsError(err?.message || "Failed to load admins");
    } finally {
      setLoadingAdmins(false);
    }
  }

  // const openAdminsFor = async (lender: Lender) => {
  //   // setShowAdminsFor(lender);
  //   // setEditingAdminId(null);
  //   // setAdminEditForm({});
  //   await fetchAdmins(lender.id);
  // };

  const closeAdmins = () => {
    setShowAdminsFor(null);
    setAdmins([]);
    setAdminsError(null);
    setEditingAdminId(null);
    setAdminEditForm({});
  };

  const startEditAdmin = (a: Admin) => {
    setEditingAdminId(a.id ?? null);
    setAdminEditForm({
      id: a.id,
      firstName: a.firstName,
      lastName: a.lastName,
      email: a.email,
      phone: a.phone,
    });
  };

  const cancelEditAdmin = () => {
    setEditingAdminId(null);
    setAdminEditForm({});
  };

  const saveAdminEdit = async () => {
    const adminId = editingAdminId;
    if (!adminId) return alert("No admin selected for edit.");

    if (
      !(
        adminEditForm.firstName ||
        adminEditForm.lastName ||
        adminEditForm.email
      )
    ) {
      return alert(
        "Please provide at least one field to update (first name / last name / email).",
      );
    }

    setAdminSaving(true);

    setAdmins((prev) =>
      prev.map((p) => (p.id === adminId ? { ...p, ...adminEditForm } : p)),
    );

    try {
      const token = sessionStorage.getItem("admin_token");
      const res = await fetch(
        `${API_BASE}/admin/lenders/admin/update/${adminId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            firstName: adminEditForm.firstName,
            lastName: adminEditForm.lastName,
            email: adminEditForm.email,
            phone: adminEditForm.phone,
          }),
        },
      );

      if (!res.ok) {
        throw new Error(`Save failed: ${res.status}`);
      }

      const json = await res.json().catch(() => ({}));
      if (json && json.data) {
        const serverObj = json.data;
        setAdmins((prev) =>
          prev.map((p) => (p.id === adminId ? { ...p, ...serverObj } : p)),
        );
      }

      setEditingAdminId(null);
      setAdminEditForm({});
    } catch (err: any) {
      console.error("saveAdminEdit error:", err);
      alert(err?.message || "Failed to save admin. Changes rolled back.");
      if (showAdminsFor?.id) {
        await fetchAdmins(showAdminsFor.id);
      }
    } finally {
      setAdminSaving(false);
    }
  };

  const activeLenders = useMemo(
    () => lenders.filter((l) => l.status === "ACTIVE").length,
    [lenders],
  );
  const inactiveLenders = useMemo(
    () => lenders.filter((l) => l.status !== "ACTIVE").length,
    [lenders],
  );

  const activeMenuLender = useMemo(
    () => lenders.find((lender) => String(lender.id) === openMenuId) || null,
    [lenders, openMenuId],
  );

  const isDeletedView = listView === "archived";
  const isSearchEmpty =
    debouncedSearch !== "" && lenders.length === 0 && !loading;
  const isFilterEmpty =
    debouncedSearch === "" &&
    profileFilter !== "ALL" &&
    total === 0 &&
    !loading;
  const isTotalEmpty =
    debouncedSearch === "" &&
    profileFilter === "ALL" &&
    total === 0 &&
    !loading;
  const profileFilterLabel =
    profileFilter === "COMPLETED"
      ? "Complete"
      : profileFilter === "INCOMPLETE"
        ? "Incomplete"
        : profileFilter === "DRAFT"
          ? "Draft"
          : "All";

  const InfoTip = ({ text }: { text: string }) => (
    <div className="relative group cursor-pointer">
      <span className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
        ⓘ
      </span>
      <div className="absolute left-1/2 top-full z-50 mt-2 hidden w-64 -translate-x-1/2 rounded-md bg-gray-900 px-3 py-2 text-xs text-white group-hover:block">
        {text}
      </div>
    </div>
  );

  const statCards = [
    {
      label: "Total Lenders",
      value: totalLenders,
      icon: Building2,
      iconWrap: "bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-400",
      hint: "All lender organizations",
    },
    {
      label: "Active Lenders",
      value: activeLenders,
      icon: Activity,
      iconWrap:
        "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
      hint: "On this page",
    },
    {
      label: "Inactive Lenders",
      value: inactiveLenders,
      icon: UserCheck,
      iconWrap:
        "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
      hint: "On this page",
    },
  ] as const;

  const tabs: {
    key: "lenders" | "archived" | "invites";
    label: string;
    count: number;
    icon?: React.ReactNode;
  }[] = [
    { key: "lenders", label: "All Lenders", count: tabCounts.lenders },
    {
      key: "archived",
      label: "Deleted",
      count: tabCounts.deleted,
      icon: <Trash2 size={13} />,
    },
    { key: "invites", label: "Invitations", count: tabCounts.invites },
  ];

  return (
    <div className="w-full pb-6 transition-colors duration-300">
      <PageMeta
        title="Lenders | Admin"
        description="Manage lender organizations, products, and invitations"
      />
      <div className="w-full">
        {/* Header */}
        <div className="mb-4 rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
                <Building2 size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="ds-page-title !text-[22px]">All Lenders</h1>
                  <button
                    type="button"
                    onClick={() => {
                      fetchLenders();
                      fetchTabCounts();
                    }}
                    disabled={loading}
                    title="Refresh"
                    aria-label="Refresh lenders"
                    className="group inline-flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary transition hover:bg-brand-25 hover:text-brand-500 disabled:opacity-50"
                  >
                    <RefreshCcw
                      size={14}
                      className={
                        loading
                          ? "animate-spin"
                          : "transition-transform duration-500 group-hover:rotate-180"
                      }
                    />
                  </button>
                </div>
                <p className="mt-0.5 text-[13px] text-text-secondary">
                  Manage lender organizations, products and invitations.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {statCards.map(({ label, value, icon: Icon }, i) => (
                <div
                  key={label}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 ${
                    i === 0
                      ? "border-brand-100 bg-brand-25 text-brand-700"
                      : i === 1
                        ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                        : "border-amber-100 bg-amber-50 text-amber-700"
                  }`}
                  title={label === "Total Lenders" ? "All lender organizations" : "On this page"}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-lg font-bold leading-none tabular-nums">
                    {value}
                  </span>
                  <span className="text-xs font-medium opacity-80">
                    {label.replace(" Lenders", "")}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto border-t border-border px-5 py-3">
            <button
              type="button"
              onClick={() => navigate("/add-lender")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-500 px-3.5 text-[13px] font-semibold text-white transition hover:bg-brand-600"
            >
              <TiPlus className="h-3.5 w-3.5" />
              Add Lender
            </button>
            <span className="mx-1 h-5 w-px shrink-0 bg-border" />
            <button type="button" onClick={() => navigate("/assigned-products")} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              <PackagePlus className="h-4 w-4" />
              Assign Products
            </button>
            <button type="button" onClick={() => navigate("/view-assigned-products")} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              <Eye className="h-4 w-4" />
              View Assigned
            </button>
            <button type="button" onClick={() => setIsInviteOpen(true)} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              <Users className="h-4 w-4" />
              Invite
            </button>
            <button type="button" onClick={() => setIsBulkInviteOpen(true)} className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
              <Upload className="h-4 w-4" />
              Bulk Invite
            </button>
            <button
              type="button"
              onClick={copyPublicPartnerLink}
              title={publicPartnerLink}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <Link2 className="h-4 w-4" />
              Signup Link
            </button>
          </div>
        </div>

        {/* Tabs + search + rows per page */}
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-white p-2 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
          <div className="scrollbar-hide flex gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const active = listView === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setListView(tab.key);
                    if (tab.key !== "invites") {
                      setCurrentPage(1);
                      setQuery("");
                    }
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                    active
                      ? "bg-brand-500 text-white"
                      : "text-text-secondary hover:bg-surface hover:text-text-primary dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  <span
                    className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-text-secondary dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {formatTabCount(tab.count)}
                  </span>
                </button>
              );
            })}
          </div>

          {listView !== "invites" ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:pr-1">
              <div className="group relative w-full sm:w-72">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search lenders…"
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>

              <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
                Profile
                <select
                  value={profileFilter}
                  onChange={(e) =>
                    setProfileFilter(
                      e.target.value as
                        | "ALL"
                        | "DRAFT"
                        | "INCOMPLETE"
                        | "COMPLETED",
                    )
                  }
                  className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="ALL">All</option>
                  <option value="DRAFT">Draft</option>
                  <option value="INCOMPLETE">Incomplete</option>
                  <option value="COMPLETED">Complete</option>
                </select>
              </label>

              <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
                Rows per page
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setCurrentPage(1);
                    setPageSize(Number(e.target.value));
                  }}
                  className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {[4, 8, 12, 16, 20, 40].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
        </div>

        {listView === "invites" ? (
          <LenderInvitesPanel
            key={inviteListKey}
            apiBase={API_BASE}
            getAuthHeaders={getAuthHeaders}
            onBulkInvite={() => setIsBulkInviteOpen(true)}
          />
        ) : (
          <>
            {/* Content */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div
                    key={i}
                    className="h-56 animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-1 bg-slate-200 dark:bg-slate-700" />
                    <div className="space-y-3 p-4">
                      <div className="flex gap-3">
                        <div className="h-11 w-11 rounded-xl bg-slate-100 dark:bg-slate-800" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-3/4 rounded bg-slate-100 dark:bg-slate-800" />
                          <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>
                      <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800" />
                      <div className="h-8 rounded bg-slate-100 dark:bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isTotalEmpty ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#4C78F5]/10 text-[#4C78F5]">
                  {isDeletedView ? (
                    <Trash2 size={26} />
                  ) : (
                    <Building2 size={26} />
                  )}
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {isDeletedView ? "No deleted lenders" : "No lenders yet"}
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                  {isDeletedView
                    ? "Deleted lenders appear here for 30 days. Restore before they are permanently removed."
                    : "Get started by adding the first lender organization to the platform."}
                </p>
                {!isDeletedView && (
                  <button
                    type="button"
                    onClick={openAdd}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#4C78F5] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3A5FD4]"
                  >
                    <TiPlus className="h-3.5 w-3.5" />
                    Add Lender
                  </button>
                )}
              </div>
            ) : isFilterEmpty ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <SearchX size={26} />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  No {profileFilterLabel.toLowerCase()} profiles
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  No {isDeletedView ? "deleted " : ""}lenders currently have a{" "}
                  {profileFilterLabel.toLowerCase()} profile.
                </p>
                <button
                  type="button"
                  onClick={() => setProfileFilter("ALL")}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Show all profiles
                </button>
              </div>
            ) : isSearchEmpty ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <SearchX size={26} />
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  No results found
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  We couldn’t find any{" "}
                  {isDeletedView ? "deleted lender" : "lender"} matching{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    “{query}”
                  </span>
                  {profileFilter !== "ALL"
                    ? ` with a ${profileFilterLabel.toLowerCase()} profile`
                    : ""}
                  . Try a different name, email, or phone.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <X size={14} />
                    Clear search
                  </button>
                  {!isDeletedView && (
                    <button
                      type="button"
                      onClick={openAdd}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C78F5] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#3A5FD4]"
                    >
                      <TiPlus className="h-3.5 w-3.5" />
                      Add Lender
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
              {lenders.length > 0 && (
                <div className="mb-3 flex flex-col gap-2 rounded-2xl border border-border bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = somePageSelected;
                      }}
                      onChange={toggleSelectAllPage}
                      disabled={bulkLoading || !!rowLoadingId}
                      className="h-4 w-4 rounded border-slate-300 text-[#4C78F5] focus:ring-[#4C78F5]/30"
                    />
                    {allPageSelected ? "Clear page" : "Select page"}
                    {selectedIds.length > 0 && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {selectedIds.length} selected
                      </span>
                    )}
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        disabled={bulkLoading}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Clear
                      </button>
                    )}
                    {isDeletedView ? (
                      <button
                        type="button"
                        onClick={handleBulkRestore}
                        disabled={
                          selectedIds.length === 0 ||
                          bulkLoading ||
                          !!rowLoadingId
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C78F5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3A5FD4] disabled:opacity-50"
                      >
                        {bulkLoading ? (
                          <RefreshCcw size={13} className="animate-spin" />
                        ) : (
                          <RotateCcw size={13} />
                        )}
                        Restore selected
                        {selectedIds.length > 0
                          ? ` (${selectedIds.length})`
                          : ""}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleBulkDelete}
                        disabled={
                          selectedIds.length === 0 ||
                          bulkLoading ||
                          !!rowLoadingId
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        {bulkLoading ? (
                          <RefreshCcw size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        Delete selected
                        {selectedIds.length > 0
                          ? ` (${selectedIds.length})`
                          : ""}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700!">
                  <thead>
                    <tr>
                      <th className="w-10">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = somePageSelected;
                          }}
                          onChange={toggleSelectAllPage}
                          disabled={bulkLoading || !!rowLoadingId}
                          className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500/30"
                          aria-label="Select page"
                        />
                      </th>
                      <th>Lender</th>
                      <th className="hidden md:table-cell">Contact</th>
                      <th className="hidden xl:table-cell">Broker</th>
                      <th>Status</th>
                      <th className="hidden md:table-cell">Profile</th>
                      <th className="hidden lg:table-cell">
                        {isDeletedView ? "Deleted" : "Created"}
                      </th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lenders.map((l) => {
                      const id = String(l.id);
                      const isSelected = selectedIds.includes(id);
                      const contactName = formatLenderContactName(l);
                      return (
                        <tr
                          key={l.id}
                          onClick={() => navigate(`/lender-detail/${l.id}`)}
                          className={`cursor-pointer ${isSelected ? "bg-brand-500/[0.05]" : ""}`}
                        >
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={bulkLoading || !!rowLoadingId}
                              onChange={() => toggleSelect(id)}
                              className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500/30"
                              aria-label={`Select ${l.name}`}
                            />
                          </td>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-brand-100 bg-brand-50 dark:border-brand-500/20 dark:bg-brand-500/10">
                                {l.profileImage ? (
                                  <img
                                    src={`${API_BASE}/public${l.profileImage}`}
                                    className="h-full w-full object-cover"
                                    onError={(e: any) =>
                                      (e.currentTarget.src = "/circle_logo.png")
                                    }
                                    alt={l.name}
                                  />
                                ) : (
                                  <Building2
                                    size={18}
                                    className="text-brand-500"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="ds-table-title max-w-[220px]" title={l.name}>
                                  {l.name || "Unnamed lender"}
                                </p>
                                {contactName ? (
                                  <p
                                    className="ds-table-meta max-w-[220px]"
                                    title={contactName}
                                  >
                                    {contactName}
                                  </p>
                                ) : null}
                                {l.email ? (
                                  <p className="ds-table-meta max-w-[220px] md:hidden" title={l.email}>
                                    {l.email}
                                  </p>
                                ) : null}
                                <span
                                  className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide md:hidden ${profileStatusMeta(l.profileStatus).className}`}
                                >
                                  {profileStatusMeta(l.profileStatus).label}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="hidden md:table-cell">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Mail size={13} className="shrink-0 text-brand-400" />
                                {l.email ? (
                                  <span className="max-w-[240px] truncate text-sm text-text-primary" title={l.email}>
                                    {l.email}
                                  </span>
                                ) : (
                                  <span className="text-xs italic text-text-secondary/70">No email</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <Phone size={13} className="shrink-0 text-brand-400" />
                                {l.phone ? (
                                  <span className="text-[13px] text-text-secondary">{l.phone}</span>
                                ) : (
                                  <span className="text-xs italic text-text-secondary/70">No phone added</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="hidden xl:table-cell">
                            {l.brokerName ? (
                              <span
                                className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-brand-500/15 bg-brand-500/5 px-2 py-0.5 text-xs font-semibold text-brand-500"
                                title={l.brokerName}
                              >
                                <Users size={12} className="shrink-0" />
                                <span className="truncate">{l.brokerName}</span>
                              </span>
                            ) : (
                              <span className="text-xs text-text-secondary">
                                No broker assigned
                              </span>
                            )}
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => {
                                if (!rowLoadingId && !isDeletedView) changeStatusFor(l);
                              }}
                              disabled={!!rowLoadingId || isDeletedView}
                              title={
                                isDeletedView
                                  ? "Deleted — restore to change status"
                                  : "Toggle status"
                              }
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition hover:opacity-80 disabled:opacity-60 ${
                                isDeletedView
                                  ? "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-500 dark:bg-slate-600/30 dark:text-slate-200"
                                  : statusClass(l.status)
                              }`}
                            >
                              {isDeletedView ? (
                                <>
                                  <Trash2 size={10} />
                                  DELETED
                                </>
                              ) : (
                                <>
                                  {l.status === "ACTIVE" && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  )}
                                  {l.status || "UNKNOWN"}
                                </>
                              )}
                            </button>
                          </td>
                          <td className="hidden md:table-cell">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${profileStatusMeta(l.profileStatus).className}`}
                            >
                              {profileStatusMeta(l.profileStatus).label}
                            </span>
                          </td>
                          <td className="hidden lg:table-cell">
                            <span className="text-sm text-text-secondary">
                              {(() => {
                                const raw = isDeletedView ? l.deletedAt : l.createdAt;
                                return raw
                                  ? new Date(raw).toLocaleDateString("en-GB", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "Not available";
                              })()}
                            </span>
                            {isDeletedView && typeof l.daysUntilPurge === "number" ? (
                              <p
                                className={`mt-0.5 text-xs font-semibold ${
                                  l.daysUntilPurge <= 7
                                    ? "text-red-600 dark:text-red-400"
                                    : "text-amber-700 dark:text-amber-400"
                                }`}
                              >
                                {l.daysUntilPurge <= 0
                                  ? "Removes today"
                                  : `Removes in ${l.daysUntilPurge} day${l.daysUntilPurge === 1 ? "" : "s"}`}
                              </p>
                            ) : null}
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end">
                              <button
                                type="button"
                                data-lender-menu-trigger="true"
                                disabled={!!rowLoadingId}
                                title="More actions"
                                aria-label={`More actions for ${l.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openRowMenu(id, e.currentTarget);
                                }}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                                  openMenuId === id
                                    ? "border-brand-200 bg-brand-25 text-brand-600"
                                    : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                                }`}
                              >
                                {rowLoadingId === l.id ? (
                                  <RefreshCcw size={15} className="animate-spin" />
                                ) : (
                                  <MoreVertical size={16} />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}

            {/* Pagination */}
            {!loading && total > 0 && (
              <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Showing{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {showingFrom}–{showingTo}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {total}
                  </span>{" "}
                  lender{total === 1 ? "" : "s"}
                </p>

                {totalPages > 1 ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => gotoPage(currentPage - 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <ChevronLeft size={16} />
                      Prev
                    </button>
                    {getPageNumbers().map((page, index) =>
                      page === "ellipsis" ? (
                        <span
                          key={`e-${index}`}
                          className="px-1 text-sm text-slate-400"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={page}
                          type="button"
                          onClick={() => gotoPage(page)}
                          className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition ${
                            page === currentPage
                              ? "bg-[#4C78F5] text-white"
                              : "border border-border text-slate-700 hover:bg-surface dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          }`}
                        >
                          {page}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => gotoPage(currentPage + 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Next
                      <ChevronRight size={16} />
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            {activeMenuLender &&
              createPortal(
                <div
                  ref={menuRef}
                  style={{
                    position: "fixed",
                    top: menuPos.top,
                    left: menuPos.left,
                    width: MENU_WIDTH,
                  }}
                  className="z-[9999] overflow-hidden rounded-xl border border-border bg-white py-1 dark:border-slate-700 dark:bg-slate-900"
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      navigate(`/lender-detail/${activeMenuLender.id}`);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                  >
                    <Eye size={14} className="text-brand-500" />
                    View details
                  </button>
                  {isDeletedView ? (
                    <button
                      type="button"
                      disabled={!!rowLoadingId}
                      onClick={() => {
                        setOpenMenuId(null);
                        handleRestore(activeMenuLender);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600 disabled:opacity-60"
                    >
                      <RotateCcw size={14} className="text-brand-500" />
                      Restore
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={!!rowLoadingId}
                        onClick={() => {
                          setOpenMenuId(null);
                          setTransferringLender(activeMenuLender);
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600 disabled:opacity-60"
                      >
                        <ArrowRightLeft size={14} className="text-brand-500" />
                        Transfer portal
                      </button>
                      <button
                        type="button"
                        disabled={!!rowLoadingId}
                        onClick={() => {
                          setOpenMenuId(null);
                          navigate(`/update-lender/${activeMenuLender.id}`);
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600 disabled:opacity-60"
                      >
                        <Pencil size={14} className="text-brand-500" />
                        Edit
                      </button>
                      <div className="my-1 border-t border-border dark:border-slate-800" />
                      <button
                        type="button"
                        disabled={!!rowLoadingId}
                        onClick={() => {
                          setOpenMenuId(null);
                          handleDelete(activeMenuLender);
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-950/40"
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </>
                  )}
                </div>,
                document.body,
              )}

            {/* Add Lender Modal */}
            {isAddOpen && (
              <div className="fixed inset-0 z-500000 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                <div className="bg-white rounded-xl p-6 w-full max-w-2xl dark:bg-slate-900 dark:border dark:border-slate-700">
                  {/* HEADER */}
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Create Lender
                    </h2>
                    <button
                      disabled={showAssignPopup}
                      onClick={() => !showAssignPopup && setIsAddOpen(false)}
                      className="text-gray-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-500"
                    >
                      Close
                    </button>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    {/* ================= ORGANIZATION SECTION ================= */}
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                          Organization Details
                        </h3>
                        <InfoTip text="Basic information about the lender organization." />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Organization Name
                          </span>
                          <input
                            value={form.organizationName}
                            onChange={(e) => {
                              setForm({
                                ...form,
                                organizationName: e.target.value,
                              });
                              setErrors((prev) => ({
                                ...prev,
                                organizationName: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.organizationName ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.organizationName && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.organizationName}
                            </p>
                          )}
                        </label>

                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Organization Email
                          </span>
                          <input
                            value={form.organizationEmail}
                            onChange={(e) => {
                              setForm({
                                ...form,
                                organizationEmail: e.target.value,
                              });
                              setErrors((prev) => ({
                                ...prev,
                                organizationEmail: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.organizationEmail ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.organizationEmail && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.organizationEmail}
                            </p>
                          )}
                        </label>

                        <label className="block md:col-span-1">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Organization Phone
                          </span>
                          <input
                            value={form.organizationPhone}
                            onChange={(e) => {
                              setForm({
                                ...form,
                                organizationPhone: e.target.value,
                              });
                              setErrors((prev) => ({
                                ...prev,
                                organizationPhone: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.organizationPhone ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.organizationPhone && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.organizationPhone}
                            </p>
                          )}
                        </label>
                      </div>
                    </div>

                    {/* ================= ADMIN SECTION ================= */}
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                          Admin Details
                        </h3>
                        <InfoTip text="Admin user who will manage this lender." />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* First + Last Name parallel */}
                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Admin First Name
                          </span>
                          <input
                            value={form.adminFirstName}
                            onChange={(e) => {
                              setForm({
                                ...form,
                                adminFirstName: e.target.value,
                              });
                              setErrors((prev) => ({
                                ...prev,
                                adminFirstName: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.adminFirstName ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.adminFirstName && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.adminFirstName}
                            </p>
                          )}
                        </label>

                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Admin Last Name
                          </span>
                          <input
                            value={form.adminLastName}
                            onChange={(e) => {
                              setForm({
                                ...form,
                                adminLastName: e.target.value,
                              });
                              setErrors((prev) => ({
                                ...prev,
                                adminLastName: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.adminLastName ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.adminLastName && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.adminLastName}
                            </p>
                          )}
                        </label>

                        {/* Email + Password parallel */}
                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Admin Email
                          </span>
                          <input
                            value={form.adminEmail}
                            onChange={(e) => {
                              setForm({ ...form, adminEmail: e.target.value });
                              setErrors((prev) => ({
                                ...prev,
                                adminEmail: "",
                              }));
                            }}
                            className={`w-full px-3 py-2 mt-1 border rounded-md
${errors.adminEmail ? "border-red-500" : "border-gray-300"}
bg-white text-gray-900
dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                          />
                          {errors.adminEmail && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.adminEmail}
                            </p>
                          )}
                        </label>

                        <label className="block">
                          <span className="text-sm text-gray-700 dark:text-slate-200">
                            Admin Password
                          </span>

                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              value={form.adminPassword}
                              onChange={(e) => {
                                setForm({
                                  ...form,
                                  adminPassword: e.target.value,
                                });
                                setErrors((prev) => ({
                                  ...prev,
                                  adminPassword: "",
                                }));
                              }}
                              className={`w-full px-3 py-2 mt-1 border rounded-md pr-10
      ${errors.adminPassword ? "border-red-500" : "border-gray-300"}
      bg-white text-gray-900
      dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100`}
                            />

                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 dark:text-white"
                            >
                              {showPassword ? (
                                <EyeOff size={18} />
                              ) : (
                                <Eye size={18} />
                              )}
                            </button>
                          </div>

                          {errors.adminPassword && (
                            <p className="text-xs text-red-600 mt-1">
                              {errors.adminPassword}
                            </p>
                          )}
                        </label>
                      </div>
                    </div>

                    {/* ================= BROKER SECTION ================= */}
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                          Broker Assignment
                        </h3>
                        <InfoTip text="Optional broker assignment for this lender." />
                      </div>

                      <label className="block">
                        <span className="text-sm text-gray-700 dark:text-slate-200">
                          Assign Broker (optional)
                        </span>
                        <select
                          value={form.brokerOrgId}
                          onChange={(e) =>
                            setForm({ ...form, brokerOrgId: e.target.value })
                          }
                          className="w-full px-3 py-2 mt-1 border rounded-md bg-white text-gray-900
                border-gray-300
                dark:bg-slate-800 dark:border-slate-600 dark:text-gray-100"
                        >
                          <option value="">No broker (none)</option>
                          {loadingBrokers && (
                            <option value="" disabled>
                              Loading brokers...
                            </option>
                          )}
                          {!loadingBrokers &&
                            brokers.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                                {b.email ? ` (${b.email})` : ""}
                              </option>
                            ))}
                        </select>

                        {brokersError && (
                          <div className="text-xs text-red-500 mt-1">
                            {brokersError}
                          </div>
                        )}
                      </label>
                    </div>

                    {/* ================= ERRORS ================= */}
                    {formError && (
                      <div className="text-sm text-red-600">{formError}</div>
                    )}

                    {/* ================= ACTIONS ================= */}
                    <div className="flex justify-end gap-3 pt-3">
                      {/* <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md
              dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button> */}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 bg-[#4C78F5] text-white rounded-md hover:bg-blue-700 disabled:opacity-70"
                      >
                        {submitting ? "Creating..." : "Create Lender"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            <TransferLenderPortalModal
              lender={transferringLender}
              apiBase={API_BASE}
              onClose={() => setTransferringLender(null)}
              onTransferred={() => {
                fetchLenders();
              }}
            />

            {/* Edit Lender Modal */}
            {editingLender && (
              <EditLenderModal
                isOpen={true}
                lender={editingLender}
                brokers={brokers}
                onClose={() => setEditingLender(null)}
                onSave={handleEditSave}
              />
            )}

            {/* Admins Modal (with inline edit) */}
            {showAdminsFor && (
              <div className="fixed inset-0 z-600000 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                <div className="bg-white rounded-xl p-6 w-full max-w-2xl dark:bg-slate-900 dark:border dark:border-slate-700">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Admins for {showAdminsFor.name}
                    </h2>
                    <button
                      onClick={closeAdmins}
                      className="text-gray-500 hover:text-gray-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      Close
                    </button>
                  </div>

                  <div>
                    {loadingAdmins ? (
                      <div className="py-8 text-center text-gray-500 dark:text-slate-400">
                        Loading admins...
                      </div>
                    ) : adminsError ? (
                      <div className="py-8 text-center text-red-600 dark:text-red-400">
                        {adminsError}
                      </div>
                    ) : admins.length === 0 ? (
                      <div className="py-8 text-center text-gray-500 dark:text-slate-400">
                        No admins found for this lender.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {admins.map((a, idx) => (
                          <div
                            key={a.id ?? idx}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 transition"
                          >
                            {editingAdminId === a.id ? (
                              /* ===== EDIT MODE ===== */
                              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
                                <input
                                  value={adminEditForm.firstName || ""}
                                  onChange={(e) =>
                                    setAdminEditForm({
                                      ...adminEditForm,
                                      firstName: e.target.value,
                                    })
                                  }
                                  placeholder="First name"
                                  className="col-span-1 px-3 py-2 rounded-lg border text-sm
            border-slate-300 dark:border-slate-600
            bg-white dark:bg-slate-900
            text-slate-900 dark:text-white
            focus:ring-2 focus:ring-blue-500/30"
                                />

                                <input
                                  value={adminEditForm.lastName || ""}
                                  onChange={(e) =>
                                    setAdminEditForm({
                                      ...adminEditForm,
                                      lastName: e.target.value,
                                    })
                                  }
                                  placeholder="Last name"
                                  className="col-span-1 px-3 py-2 rounded-lg border text-sm
            border-slate-300 dark:border-slate-600
            bg-white dark:bg-slate-900
            text-slate-900 dark:text-white
            focus:ring-2 focus:ring-blue-500/30"
                                />

                                <input
                                  value={adminEditForm.email || ""}
                                  onChange={(e) =>
                                    setAdminEditForm({
                                      ...adminEditForm,
                                      email: e.target.value,
                                    })
                                  }
                                  placeholder="Email"
                                  className="col-span-2 px-3 py-2 rounded-lg border text-sm
            border-slate-300 dark:border-slate-600
            bg-white dark:bg-slate-900
            text-slate-900 dark:text-white
            focus:ring-2 focus:ring-blue-500/30"
                                />

                                <input
                                  value={adminEditForm.phone || ""}
                                  onChange={(e) =>
                                    setAdminEditForm({
                                      ...adminEditForm,
                                      phone: e.target.value,
                                    })
                                  }
                                  placeholder="Phone"
                                  className="col-span-1 px-3 py-2 rounded-lg border text-sm
            border-slate-300 dark:border-slate-600
            bg-white dark:bg-slate-900
            text-slate-900 dark:text-white
            focus:ring-2 focus:ring-blue-500/30"
                                />

                                <div className="col-span-full flex justify-end gap-2 mt-2">
                                  <button
                                    onClick={cancelEditAdmin}
                                    disabled={adminSaving}
                                    className="px-4 py-2 rounded-lg border text-sm font-semibold
              border-slate-300 dark:border-slate-600
              text-slate-700 dark:text-slate-200
              hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                                  >
                                    Cancel
                                  </button>

                                  <button
                                    onClick={saveAdminEdit}
                                    disabled={adminSaving}
                                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold
              hover:bg-blue-700 transition disabled:opacity-70"
                                  >
                                    {adminSaving ? "Saving..." : "Save Changes"}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                {/* LEFT SIDE - AVATAR + INFO */}
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                  {/* Avatar initials */}
                                  <div className="h-12 w-12 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm uppercase shrink-0">
                                    {a.firstName?.[0] || "A"}
                                    {a.lastName?.[0] || ""}
                                  </div>

                                  {/* Name & email */}
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                                      {a.firstName || "—"} {a.lastName || ""}
                                    </p>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                                      {a.email || "No email"}
                                    </p>
                                  </div>
                                </div>

                                {/* RIGHT SIDE - PHONE + ACTION */}
                                <div className="flex items-center gap-3">
                                  <span
                                    className="px-3 py-1 rounded-full text-xs font-semibold
        bg-slate-100 dark:bg-slate-800
        text-slate-600 dark:text-slate-300"
                                  >
                                    {a.phone || "No phone"}
                                  </span>

                                  <button
                                    onClick={() => startEditAdmin(a)}
                                    className="px-4 py-2 rounded-lg text-sm font-semibold
          bg-blue-600 text-white
          hover:bg-blue-700 active:scale-95 transition"
                                  >
                                    Edit
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      onClick={closeAdmins}
                      className="px-4 py-2 bg-gray-100 rounded-md
                           dark:bg-slate-800 dark:text-slate-100"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {showAssignPopup && newCreatedLenderId && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
            <LenderProductAssign
              lenderId={newCreatedLenderId}
              onClose={() => {}} // disabled
              onSuccess={async () => {
                setShowAssignPopup(false);
                setNewCreatedLenderId(null);
                await Promise.all([fetchLenders(), fetchTabCounts()]);
              }}
            />
          </div>
        </div>
      )}

      {isInviteOpen && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            {/* HEADER */}
            <div className="flex items-center justify-between bg-[#4C78F5] px-6 py-4 text-white">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Users size={18} />
                Invite Lender
              </h2>

              <button
                onClick={() => setIsInviteOpen(false)}
                className="text-lg text-white/80 hover:text-red-500"
              >
                ✕
              </button>
            </div>

            {/* BODY */}
            <div className="space-y-5 p-6">
              {inviteApiError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                  {inviteApiError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Company */}
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Company Name <span className="text-red-500">*</span>
                  </label>

                  <div className="relative mt-1">
                    <Building2
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="text"
                      value={inviteForm.companyName}
                      onChange={(e) => {
                        setInviteForm({
                          ...inviteForm,
                          companyName: e.target.value,
                        });
                        setInviteErrors({ ...inviteErrors, companyName: "" });
                      }}
                      placeholder="Enter company name"
                      className={`w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white ${
                        inviteErrors.companyName
                          ? "border-red-500"
                          : "border-slate-300"
                      }`}
                    />
                  </div>

                  {inviteErrors.companyName && (
                    <p className="mt-1 text-xs text-red-500">
                      {inviteErrors.companyName}
                    </p>
                  )}
                </div>

                {/* Name */}
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Full Name <span className="text-red-500">*</span>
                  </label>

                  <div className="relative mt-1">
                    <Users
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="text"
                      value={inviteForm.fullName}
                      onChange={(e) => {
                        setInviteForm({
                          ...inviteForm,
                          fullName: e.target.value,
                        });
                        setInviteErrors({ ...inviteErrors, name: "" });
                      }}
                      placeholder="Enter lender name"
                      className={`w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white ${
                        inviteErrors.name
                          ? "border-red-500"
                          : "border-slate-300"
                      }`}
                    />
                  </div>

                  {inviteErrors.name && (
                    <p className="mt-1 text-xs text-red-500">
                      {inviteErrors.name}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Email Address <span className="text-red-500">*</span>
                  </label>

                  <div className="relative mt-1">
                    <Mail
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="email"
                      value={inviteForm.email}
                      onChange={(e) => {
                        setInviteForm({ ...inviteForm, email: e.target.value });
                        setInviteErrors({ ...inviteErrors, email: "" });
                      }}
                      placeholder="example@email.com"
                      className={`w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white ${
                        inviteErrors.email
                          ? "border-red-500"
                          : "border-slate-300"
                      }`}
                    />
                  </div>
                  {inviteErrors.email && (
                    <p className="mt-1 text-xs text-red-500">
                      {inviteErrors.email}
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Phone Number <span className="text-red-500">*</span>
                  </label>

                  <div className="relative mt-1">
                    <Phone
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="text"
                      value={inviteForm.phone}
                      onChange={(e) => {
                        const formatted = formatUSPhone(e.target.value);

                        setInviteForm({
                          ...inviteForm,
                          phone: formatted,
                        });

                        setInviteErrors({
                          ...inviteErrors,
                          phone: "",
                        });
                      }}
                      placeholder="222-222-2222"
                      maxLength={12}
                      className={`w-full rounded-lg border bg-white py-2.5 pl-9 pr-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4C78F5]/30 dark:border-slate-600 dark:bg-slate-800 dark:text-white ${
                        inviteErrors.phone
                          ? "border-red-500"
                          : "border-slate-300"
                      }`}
                    />
                  </div>
                  {inviteErrors.phone && (
                    <p className="mt-1 text-xs text-red-500">
                      {inviteErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              {/* ACTIONS */}
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  onClick={() => setIsInviteOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  onClick={handleInvite}
                  disabled={inviteLoading}
                  className="rounded-lg bg-[#4C78F5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f4370] active:scale-95 disabled:opacity-60"
                >
                  {inviteLoading ? "Sending..." : "Send Invite"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isBulkInviteOpen && (
        <BulkInviteLendersModal
          apiBase={API_BASE}
          getAuthHeaders={getAuthHeaders}
          onClose={() => setIsBulkInviteOpen(false)}
          onComplete={() => {
            setListView("invites");
            setInviteListKey((k) => k + 1);
            fetchTabCounts();
          }}
        />
      )}
    </div>
  );
}
