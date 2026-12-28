'use client';

import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { isExternalImage } from "@/lib/image-src";
import toast from 'react-hot-toast';
import { Search, Filter, Send } from 'lucide-react';

interface ProcurementProduct {
  productId: string;
  productName: string;
  productImage: string;
  sku: string;
  brandName: string | null;
  mrp: number;
  costPrice: number;
  sellPrice: number;
  currentStock: number;
  orderQuantity: number;
  /** what customers pay per box after the offer: buying above this loses money */
  breakEvenPrice: number | null;
  /** expected cost saved on the order lines */
  expectedCost: number | null;
  requiredQuantity: number;
  bidding: boolean;
  unit: string;
}

// Colour of an opening (ceiling) rate: green = at or below expected cost, yellow = less profit, red = loss
const cents = (n: number) => Math.round(n * 100);
function rateTone(p: { costPrice: number; breakEvenPrice: number | null; expectedCost: number | null; mrp: number }) {
  if (p.breakEvenPrice != null && cents(p.costPrice) > cents(p.breakEvenPrice)) return 'border-red-500 bg-red-50 text-red-700';
  if (p.mrp > 0 && (cents(p.costPrice) > cents(p.mrp) || cents(p.costPrice) * 2 < cents(p.mrp))) return 'border-red-500 bg-red-50 text-red-700';
  if (p.expectedCost != null && cents(p.costPrice) > cents(p.expectedCost)) return 'border-amber-400 bg-amber-50 text-amber-800';
  return 'border-green-500 bg-green-50 text-green-800';
}

interface Brand {
  id: string;
  name: string;
}

export default function NewProcurementPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderIds = searchParams.get('orderIds')?.split(',') || [];

  const [products, setProducts] = useState<ProcurementProduct[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<ProcurementProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [brands, setBrands] = useState<Brand[]>([]);
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const draftKey = `supplier-shortlist-v2-${orderIds.join('-')}`;
    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        setProducts(parsed);
        setFilteredProducts(parsed);
        extractBrands(parsed);
        setLoading(false);
      } catch {
        fetchAggregatedData();
      }
    } else {
      fetchAggregatedData();
    }
  }, []);

  const fetchAggregatedData = async () => {
    try {
      const res = await fetch('/api/admin/procurement/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds }),
      });
      const data = await res.json();
      if (res.ok) {
        const productsWithRequired = data.products.map((p: any) => ({
          ...p,
          // server default: what the orders need minus boxes already in stock
          requiredQuantity: p.requiredQuantity,
          unit: "box",
          bidding: false,
        }));
        setProducts(productsWithRequired);
        setFilteredProducts(productsWithRequired);
        extractBrands(productsWithRequired);
        localStorage.setItem(`supplier-shortlist-v2-${orderIds.join('-')}`, JSON.stringify(productsWithRequired));
      } else {
        toast.error(data.error || 'Failed to load products');
      }
    } catch (error) {
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const extractBrands = (productList: ProcurementProduct[]) => {
    const brandMap = new Map<string, Brand>();
    productList.forEach(p => {
      if (p.brandName && !brandMap.has(p.brandName)) {
        brandMap.set(p.brandName, { id: p.brandName, name: p.brandName });
      }
    });
    setBrands(Array.from(brandMap.values()));
  };

  useEffect(() => {
    if (products.length > 0) {
      localStorage.setItem(`supplier-shortlist-v2-${orderIds.join('-')}`, JSON.stringify(products));
    }
  }, [products, orderIds]);

  useEffect(() => {
    let filtered = products;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        p.productName.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term)
      );
    }
    if (selectedBrand) {
      filtered = filtered.filter(p => p.brandName === selectedBrand);
    }
    setFilteredProducts(filtered);
  }, [searchTerm, selectedBrand, products]);

  const updateProductField = (productId: string, field: keyof ProcurementProduct, value: any) => {
    setProducts(prev => prev.map(p =>
      p.productId === productId ? { ...p, [field]: value } : p
    ));
  };

  const [hours,setHours]=useState(12);

  const handleSubmit = async (confirmWarnings = false) => {
    setSaving(true);
    try {
      const publishKey = "supplier-publish-id-"+orderIds.join("-");
      const publishId = localStorage.getItem(publishKey) || crypto.randomUUID();
      localStorage.setItem(publishKey,publishId);
      const res = await fetch('/api/admin/procurement-boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: products.filter(p=>p.requiredQuantity>0), orderIds, notes, expiresAt:new Date(Date.now()+hours*3600000).toISOString(),requestId:publishId, confirmWarnings }),
      });
      const data = await res.json();
      // Rates above break-even / above MRP / below half of MRP: ask once more
      if (res.status === 409 && Array.isArray(data.warnings)) {
        const list = data.warnings.map((w: { name: string; rate: number; problem: string }) => `• ${w.name}: ৳${w.rate.toFixed(2)} is ${w.problem}`).join('\n');
        setSaving(false);
        if (confirm(`Check these opening rates:\n\n${list}\n\nPublish anyway?`)) return handleSubmit(true);
        return;
      }
      if (res.ok) {
        localStorage.removeItem(publishKey);
        toast.success(`Procurement ${data.prNumber} created`);
        localStorage.removeItem(`supplier-shortlist-v2-${orderIds.join('-')}`);
        router.push('/dashboard/admin/procurement/'+data.id);
      } else {
        toast.error(data.message || data.error || 'Failed to create procurement');
      }
    } catch (error) {
      toast.error('An error occurred');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#0F9D8F]"></div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 p-4">
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Create Procurement</h1>

      <div className="flex flex-wrap gap-4 items-center">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="Search by product name or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none text-black"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none bg-white text-black"
          >
            <option value="">All Brands</option>
            {brands.map(brand => (
              <option key={brand.id} value={brand.name}>{brand.name}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-sm text-gray-600">
        Opening rate colours: <span className="font-medium text-green-700">green</span> = at or below expected cost ·{' '}
        <span className="font-medium text-amber-700">yellow</span> = less profit ·{' '}
        <span className="font-medium text-red-700">red</span> = above break-even (loss), above MRP or below half of MRP.
        Suppliers can only offer at or below this rate.
      </p>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <ResponsiveTable className="w-full min-w-[1350px]">
          <thead className="bg-gray-100 border-b">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Product</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">MRP</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Opening rate (max)</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase" title="Expected cost saved when the customers ordered">Expected</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase" title="What customers pay per box after the offer. Buying above this loses money.">Break-even</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Sell Price</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Order Qty</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Stock</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-500 uppercase">Required</th><th>Unit</th>
              
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredProducts.map((prod) => (
              <tr key={prod.productId} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 flex-shrink-0">
                      <Image src={prod.productImage} unoptimized={isExternalImage(prod.productImage)} alt={prod.productName} fill className="object-contain rounded" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-800">{prod.productName}</p>
                      <p className="text-xs text-gray-500">{prod.sku} {prod.brandName && `• ${prod.brandName}`}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    step="0.01"
                    value={prod.mrp}
                    onChange={(e) => updateProductField(prod.productId, 'mrp', parseFloat(e.target.value) || 0)}
                    className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] text-black"
                  />
                </td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    step="0.01"
                    value={prod.costPrice}
                    onChange={(e) => updateProductField(prod.productId, 'costPrice', parseFloat(e.target.value) || 0)}
                    className={`w-24 px-2 py-1 border-2 rounded focus:ring-1 focus:ring-[#0F9D8F] font-medium ${rateTone(prod)}`}
                  />
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">{prod.expectedCost != null ? `৳${prod.expectedCost.toFixed(2)}` : '—'}</td>
                <td className="px-4 py-3 text-sm font-semibold text-gray-800">{prod.breakEvenPrice != null ? `৳${prod.breakEvenPrice.toFixed(2)}` : '—'}</td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    step="0.01"
                    value={prod.sellPrice}
                    onChange={(e) => updateProductField(prod.productId, 'sellPrice', parseFloat(e.target.value) || 0)}
                    className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] text-black"
                  />
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">{prod.orderQuantity}</td>
                <td className="px-4 py-3 text-sm text-gray-700">{prod.currentStock}</td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min="0"
                    value={prod.requiredQuantity}
                    onChange={(e) => updateProductField(prod.productId, 'requiredQuantity', parseInt(e.target.value) || 0)}
                    className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] text-black"
                  />
                </td>
                <td><select value={prod.unit} onChange={e=>updateProductField(prod.productId,"unit",e.target.value)}><option value="box">Box</option><option value="piece">Piece</option></select></td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
        {filteredProducts.length === 0 && (
          <div className="text-center py-12 text-gray-500">No products match the filters.</div>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-4"><label>Close after (hours) <input type="number" className="w-20 border p-2" min="1" value={hours} onChange={e=>setHours(Number(e.target.value))}/></label>
        <button
          onClick={() => router.back()}
          className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          onClick={() => handleSubmit()}
          disabled={saving || hours<=0 || !products.some(p=>p.requiredQuantity>0)}
          className="px-6 py-2 bg-[#0F9D8F] text-white rounded-lg hover:bg-[#0c7d72] disabled:opacity-50 flex items-center gap-2"
        >
          <Send size={18} />
          {saving ? 'Sending...' : 'Create & publish'}
        </button>
      </div>
    </motion.div>
  );
}
