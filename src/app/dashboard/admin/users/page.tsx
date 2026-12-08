import { view } from "@/lib/server";
import { getServerSession } from "@/lib/server";
import { redirect } from "next/navigation";
import UsersTable from "@/components/UsersTable";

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

  const users = await view("dashboard-admin-users-user-findMany");

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800">User Management</h1>
        <p className="text-gray-500 mt-1">View and manage all registered users</p>
      </div>
      <UsersTable
        users={users.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
          area: u.area,
          deliveryCode: u.deliveryCode,
          bankAccountNumber: u.bankAccountNumber,
          bankBranch: u.bankBranch,
          accountHolderName: u.accountHolderName,
        }))}
      />
    </div>
  );
}
