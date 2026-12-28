import { api, view } from "@/lib/server";
import { getServerSession } from "@/lib/server";
import { redirect } from "next/navigation";
import UsersTable, { type Supplier } from "@/components/UsersTable";

export default async function AdminUsersPage() {
  const session = await getServerSession();

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    return (
      <div className="text-center py-12">
        <h1 className="text-2xl font-bold text-red-600">Unauthorized</h1>
        <p className="text-gray-600 mt-2">You do not have access to this page.</p>
      </div>
    );
  }

  // shops, delivery men, admins (accounts) + suppliers (vendors: they sign in on /supplier with an email code)
  const [users, { suppliers }] = await Promise.all([
    view("dashboard-admin-users-user-findMany"),
    api<{ suppliers: Supplier[] }>("admin/vendors"),
  ]);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">User Management</h1>
        <p className="text-gray-500 mt-1">Shops, delivery men, admins and suppliers in one place</p>
      </div>
      <UsersTable
        suppliers={suppliers}
        users={users.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
          deliveryCode: u.deliveryCode,
          bankAccountNumber: u.bankAccountNumber,
          bankBranch: u.bankBranch,
          accountHolderName: u.accountHolderName,
        }))}
      />
    </div>
  );
}
