import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import toast from "react-hot-toast";
import { ArrowLeft, UserRound } from "lucide-react";
import AdminUserForm from "./AdminUserForm";
import {
  fetchAdminById,
  isFullAccess,
  updateAdmin,
  type AdminUser,
  type AdminUserForm as FormState,
} from "./adminUserShared";

const EditSuperAdmin: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusPermissions = searchParams.get("tab") === "permissions";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchAdminById(id);
        if (!cancelled) setAdmin(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load admin");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const initial = useMemo(() => {
    if (!admin) return undefined;
    const full = isFullAccess(admin);
    return {
      firstName: admin.firstName || "",
      lastName: admin.lastName || "",
      email: admin.email || "",
      password: "",
      accessLevel: full ? ("FULL" as const) : ("CUSTOM" as const),
      permissions: full ? [] : admin.permissions || [],
    };
  }, [admin]);

  useEffect(() => {
    if (!focusPermissions || loading) return;
    const timer = setTimeout(() => {
      document
        .getElementById("admin-permissions-section")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => clearTimeout(timer);
  }, [focusPermissions, loading]);

  const handleSubmit = async (form: FormState) => {
    if (!id || submitting) return;
    try {
      setSubmitting(true);
      await updateAdmin(id, {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        accessLevel: form.accessLevel,
        permissions: form.permissions,
      });
      toast.success("Admin updated successfully");
      navigate("/all-super-admins");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update admin");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-full space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <UserRound className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Edit Admin User</h1>
            <p className="ds-page-subtitle">
              Update profile details, access level and module permissions for this administrator.
            </p>
          </div>
        </div>
        <Link
          to="/all-super-admins"
          className="ds-btn-secondary h-9 shrink-0 px-3 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Admin Users
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-2xl bg-surface dark:bg-slate-800" />
          <div className="h-64 animate-pulse rounded-2xl bg-surface dark:bg-slate-800" />
        </div>
      ) : error || !admin || !initial ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
          <p className="text-sm text-red-700 dark:text-red-300">
            {error || "Admin user not found"}
          </p>
          <Link
            to="/all-super-admins"
            className="mt-3 inline-flex text-sm font-semibold text-[#4C78F5]"
          >
            Return to list
          </Link>
        </div>
      ) : (
        <div id="admin-permissions-section">
          <AdminUserForm
            mode="edit"
            initial={initial}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => navigate("/all-super-admins")}
          />
        </div>
      )}
    </div>
  );
};

export default EditSuperAdmin;
