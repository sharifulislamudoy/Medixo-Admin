// Readable names for the customer site's pages (Activities)
const NAMES: Record<string, string> = {
  "/": "Home page",
  "/products": "Product list",
  "/bag": "Bag",
  "/check-out": "Checkout",
  "/favourite": "Favourites",
  "/history": "Order history",
  "/orders/*": "Order details",
  "/reorder": "Reorder",
  "/leaderboard": "Leaderboard",
  "/advertisement": "Offers & ads",
  "/login": "Sign in",
  "/register/customer": "Sign up",
};

export const shopPageName = (path: string) => NAMES[path] ?? path;
