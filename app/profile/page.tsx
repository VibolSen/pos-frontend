"use client";

import { FormEvent, useState } from "react";
import { FiSave } from "react-icons/fi";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, Input, PageHeader, StatusBadge } from "@/components/ui";
import { updateMyProfile } from "@/lib/api";

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = usePreferences();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateMyProfile({
        name,
        email,
        new_password: newPassword || undefined,
      });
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
      </div>
    </AdminShell>
  );
}
