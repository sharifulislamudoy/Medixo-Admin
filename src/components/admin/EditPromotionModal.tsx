"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Modal from "@/components/ui/Modal";
import ImagePickerField from "@/components/media/ImagePickerField";
import toast from "react-hot-toast";

interface PromotionModal {
  id: string;
  title: string;
  imageUrl: string;
  hyperlink?: string;
  isVisible: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  modal: PromotionModal | null;
}

export default function EditPromotionModal({ isOpen, onClose, onSuccess, modal }: Props) {
  const [title, setTitle] = useState("");
  const [hyperlink, setHyperlink] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isVisible, setIsVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (modal) {
      setTitle(modal.title);
      setHyperlink(modal.hyperlink || "");
      setImageUrl(modal.imageUrl);
      setIsVisible(modal.isVisible);
    }
  }, [modal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !imageUrl || !modal) {
      toast.error("Required fields missing");
      return;
    }

    setLoading(true);
    const toastId = toast.loading("Updating promotion modal...");

    try {
      const res = await fetch(`/api/admin/promotion-modal/${modal.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, imageUrl, hyperlink, isVisible }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to update");
      }

      toast.success("Promotion modal updated", { id: toastId });
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || "Failed to update promotion modal", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  if (!modal) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
      >
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Edit Promotion Modal</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <motion.input
              whileFocus={{ scale: 1.01 }}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none transition text-black"
              required
            />
          </div>

          {/* Hyperlink */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Hyperlink (optional)
            </label>
            <motion.input
              whileFocus={{ scale: 1.01 }}
              type="text"
              value={hyperlink}
              onChange={(e) => setHyperlink(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-[#0F9D8F] focus:border-[#0F9D8F] outline-none transition text-black"
            />
          </div>

          {/* Image from Media Library */}
          <ImagePickerField
            label="Banner Image"
            required
            value={imageUrl}
            onChange={setImageUrl}
            previewClassName="h-40"
          />

          {/* Visibility */}
          <label className="flex items-center space-x-3 cursor-pointer">
            <motion.input
              whileTap={{ scale: 0.95 }}
              type="checkbox"
              checked={isVisible}
              onChange={() => setIsVisible(!isVisible)}
              className="w-5 h-5 text-[#0F9D8F] rounded focus:ring-[#0F9D8F]"
            />
            <span className="text-sm text-gray-700">Visible on site</span>
          </label>

          {/* Submit */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-[#156A98] to-[#0F9D8F] text-white py-3 rounded-lg font-medium shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
          >
            {loading ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-2 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  ></path>
                </svg>
                Updating...
              </>
            ) : (
              "Update Promotion Modal"
            )}
          </motion.button>
        </form>
      </motion.div>
    </Modal>
  );
}
