"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiSave, FiShield, FiTrash2 } from "react-icons/fi";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, Input, PageHeader, StatusBadge } from "@/components/ui";
import { deleteBiometric, listBiometrics, updateMyProfile } from "@/lib/api";
import type { BiometricDevice } from "@/lib/types";

export default function ProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const { t } = usePreferences();
  const { showToast } = useToast();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [biometrics, setBiometrics] = useState<BiometricDevice[]>([]);

  const loadBiometrics = useCallback(async () => {
    try {
      const res = await listBiometrics();
      setBiometrics(res.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      setName(user.name);
      setEmail(user.email);
    });
    const tmr = setTimeout(loadBiometrics, 0);
    return () => clearTimeout(tmr);
  }, [user, loadBiometrics]);

  async function handleRevokeDevice(device: BiometricDevice) {
    if (!window.confirm(`Revoke biometric device "${device.device_name ?? device.credential_id}"?`)) return;
    try {
      await deleteBiometric(device.id);
      showToast(t("Biometric device revoked."), "info");
      loadBiometrics();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("Failed to revoke device."),
        "error"
      );
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateMyProfile({
        name,
        email,
        new_password: newPassword || undefined,
      });
      await refreshUser();
      setNewPassword("");
      showToast(t("Profile updated successfully."), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("Failed to update profile."),
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user) {
    return (
      <AdminShell>
        <div className="py-12 text-center text-sm text-zinc-500">
          {t("Loading...")}
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="My Profile"
          subtitle="Manage your account details and password"
          actions={
            user ? <StatusBadge label={user.role.replace("_", " ")} tone="info" /> : undefined
          }
        />

        <Card className="max-w-xl">
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <Input
              label="Full Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="New Password (leave blank to keep current)"
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <FiSave className="h-4 w-4" />
                <span>{saving ? t("Saving...") : t("Update Profile")}</span>
              </Button>
            </div>
          </form>
        </Card>

        <Card className="max-w-xl">
          <div className="mb-3 flex items-center gap-2">
            <FiShield className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t("Enrolled Biometric / Passkey Devices")}
            </h2>
          </div>
          {biometrics.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {t("No biometric devices enrolled yet. You can enroll a device from the POS Fast Switch modal.")}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {biometrics.map((dev) => (
                <li key={dev.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {dev.device_name ?? "POS Terminal"}
                    </p>
                    <p className="truncate font-mono text-xs text-zinc-500">
                      {dev.credential_id} · {dev.last_used_at ? `Last used ${new Date(dev.last_used_at).toLocaleString()}` : "Never used"}
                    </p>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleRevokeDevice(dev)}
                    aria-label={`Revoke ${dev.device_name ?? dev.credential_id}`}
                    title="Revoke Device"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
