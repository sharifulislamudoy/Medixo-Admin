// One buying list (new or old): offers, who won how many boxes, receiving, exchanges, short.
import BidMonitor from "@/components/admin/BidMonitor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BidMonitor id={id} />;
}
