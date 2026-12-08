export interface Views {
  "dashboard-admin-user-count": number;
  "dashboard-admin-user-count-2": number;
  "dashboard-admin-order-count": number;
  "dashboard-admin-users-user-findMany": Array<{ name: string; id: string; email: string; phone: string; address: string; shopName: null | string; role: "ADMIN" | "SHOP_OWNER" | "DELIVERY_BOY"; status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED"; createdAt: Date; vehicle: null | string; bankAccountNumber: null | string; bankBranch: null | string; accountHolderName: null | string; deliveryCode: null | { id: string; code: string }; area: null | { name: string; trCode: string } }>;
  "dashboard-admin-reviews-order-findMany": Array<{ user: { name: string; id: string; email: string; phone: string; shopName: null | string }; id: string; invoiceNo: string; customerName: string; deliveryDate: Date; reviewRating: null | number; reviewComment: null | string }>;
  "dashboard-admin-user-activities-user-findMany": Array<{ name: string; id: string; email: string; phone: string; role: "ADMIN" | "SHOP_OWNER" | "DELIVERY_BOY"; orders: Array<{ status: "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "RETURNED"; totalAmount: number }>; pageViews: Array<{ page: string; timestamp: Date }> }>;
}
