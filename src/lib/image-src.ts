// next/image only optimises photos from hosts listed in next.config (Cloudinary). A photo from any other
// host would crash the whole page, so those are shown as-is (unoptimized) instead.
const OPTIMISED_HOSTS = ["res.cloudinary.com"];

export function isExternalImage(src: string | null | undefined) {
  if (!src || src.startsWith("/")) return false;
  try {
    return !OPTIMISED_HOSTS.includes(new URL(src).hostname);
  } catch {
    return true;
  }
}
