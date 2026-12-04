import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import toast from "react-hot-toast";
import { ArrowLeft, Mail, ShieldPlus, UserPlus } from "lucide-react";
import AdminUserForm from "./AdminUserForm";
import { createAdmin, type AdminUserForm as FormState } from "./adminUserShared";

const CreateSuperAdmin: React.FC = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (form: FormState) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      const result = await createAdmin({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
        accessLevel: form.accessLevel,
        permissions: form.permissions,
      });
      toast.success(
        result?.message ||
          "Admin created successfully. Login credentials have been emailed.",
      );
      navigate("/all-super-admins");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create admin");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-full space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <UserPlus className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Add Admin User</h1>
            <p className="ds-page-subtitle">
              Create a platform administrator and choose full access or module-level permissions.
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

      <div className="hidden overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900 sm:block">
        <div className="grid grid-cols-3 divide-x divide-border dark:divide-slate-800">
          {[
            { step: "1", title: "Profile", desc: "Name, email & password", icon: UserPlus },
            { step: "2", title: "Access level", desc: "Full or custom access", icon: ShieldPlus },
            { step: "3", title: "Credentials", desc: "Login emailed on create", icon: Mail },
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <Icon className="h-4 w-4 shrink-0 text-brand-500" />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-text-primary dark:text-white">{item.title}</p>
                  <p className="truncate text-xs text-text-secondary">{item.desc}</p>
                </div>
                {index < 2 ? <span className="ml-auto hidden text-xs text-text-secondary lg:block">→</span> : null}
              </div>
            );
          })}
        </div>
      </div>

      <AdminUserForm
        mode="create"
        submitting={submitting}
        onSubmit={handleSubmit}
        onCancel={() => navigate("/all-super-admins")}
      />
    </div>
  );
};

export default CreateSuperAdmin;
